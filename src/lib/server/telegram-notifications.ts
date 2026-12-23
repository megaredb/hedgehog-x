import { createHash } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { and, asc, eq, inArray, lt, lte } from 'drizzle-orm';
import { createLogger } from '$lib/logger';
import { db } from './db';
import { account } from './db/auth.schema';
import { telegramDeliveries, telegramFileCache, userPreferences } from './db/schema';
import {
	deleteTelegramMessage,
	TelegramApiError,
	telegramCall,
	telegramUploadPhoto,
	type TelegramMessage
} from './telegram/api';
import { loadTelegramButtonSettings } from './telegram-buttons';
import {
	buildTelegramButtonRows,
	type TelegramInlineKeyboard
} from '$lib/notifications/telegram-buttons';
import {
	telegramDeleteRetryDelayMs,
	telegramMessageIdFromResult
} from '$lib/notifications/telegram-message';

const log = createLogger('TelegramNotifications');
const GLOBAL_GAP_MS = 45;
const CHAT_GAP_MS = 1100;
const MAX_ATTEMPTS = 5;

export interface TelegramNotificationInput {
	notificationId: string;
	userId: string;
	kind: string;
	title: string | null;
	body: string | null;
	href: string | null;
	imageUrl?: string | null;
	listenHref?: string | null;
}

function siteOrigin(): string {
	const origin = env.ORIGIN?.trim();
	if (origin) return origin.replace(/\/$/, '');
	const host = env.APP_HOST?.trim();
	if (host) return 'https://' + host.replace(/^https?:\/\//, '').replace(/\/$/, '');
	return '';
}

function telegramLinkOrigin(): string {
	return env.TELEGRAM_PUBLIC_ORIGIN?.trim().replace(/\/$/, '') || siteOrigin();
}

function httpOrigin(value: string | undefined): string | null {
	const trimmed = value?.trim();
	if (!trimmed) return null;
	try {
		const url = new URL(trimmed.includes('://') ? trimmed : 'https://' + trimmed);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
		return url.origin;
	} catch {
		return null;
	}
}

/** Public web mirrors for links opened from Telegram; hosts come from the deploy env. */
export function getTelegramMirrorOrigins(): { primary: string | null; ru: string | null } {
	return {
		primary:
			httpOrigin(env.TELEGRAM_PUBLIC_ORIGIN) ?? httpOrigin(env.ORIGIN) ?? httpOrigin(env.APP_HOST),
		ru: httpOrigin(env.TELEGRAM_PUBLIC_ORIGIN_RU) ?? httpOrigin(env.APP_HOST_RU)
	};
}

function absoluteHref(href: string | null): string | null {
	if (!href) return null;
	const value = href.trim();
	if (!value) return null;
	if (/^(https?:|tg:)/i.test(value)) return value;
	const origin = telegramLinkOrigin();
	if (value.startsWith('/') && origin) return origin + value;
	return value;
}

function escapeTelegramHtml(value: string): string {
	return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function telegramEmoji(kind: string | undefined, title: string): string {
	if (kind === 'new_chapter') return '📖';
	if (kind === 'payment') return '💳';
	if (kind === 'system') return '⚙️';
	if (kind === 'proposal') return /отклон/i.test(title) ? '❌' : '✅';
	if (kind === 'broadcast_official') return '📡';
	if (kind === 'broadcast_community') return '🎙️';
	return '🔔';
}

export function buildTelegramNotificationText(
	input: {
		kind?: string;
		title: string | null;
		body: string | null;
		href: string | null;
	},
	maxLength = 4000
): string {
	const rawTitle = input.title?.trim() || 'Новое уведомление';
	const title = rawTitle.slice(0, 255);
	const render = (bodyText: string): string => {
		const parts = [`${telegramEmoji(input.kind, title)} <b>${escapeTelegramHtml(title)}</b>`];
		if (bodyText) parts.push(escapeTelegramHtml(bodyText));
		return parts.join('\n\n');
	};
	let bodyText = input.body?.trim() ?? '';
	let text = render(bodyText);
	while (text.length > maxLength && bodyText.length > 0) {
		bodyText = bodyText.slice(0, Math.max(0, Math.floor(bodyText.length * 0.8))).trimEnd();
		text = render(bodyText ? bodyText + '…' : '');
	}
	if (text.length > maxLength) text = text.slice(0, maxLength - 1) + '…';
	return text;
}

export async function hasLinkedTelegramAccount(userId: string): Promise<boolean> {
	const [row] = await db
		.select({ id: account.id })
		.from(account)
		.where(
			and(eq(account.userId, userId), inArray(account.providerId, ['telegram-oidc', 'telegram']))
		)
		.limit(1);
	return Boolean(row);
}

export function isTelegramNotificationsConfigured(): boolean {
	return Boolean(env.TELEGRAM_BOT_TOKEN?.trim());
}

export async function enqueueTelegramNotifications(
	entries: TelegramNotificationInput[]
): Promise<void> {
	const unique = [
		...new Map(
			entries
				.filter((entry) => entry.notificationId && entry.userId)
				.map((entry) => [entry.notificationId, entry])
		).values()
	];
	if (unique.length === 0) return;
	const userIds = [...new Set(unique.map((entry) => entry.userId))];
	const preferences = await db
		.select({
			userId: userPreferences.userId,
			telegramNotifications: userPreferences.telegramNotifications,
			telegramQuiet: userPreferences.telegramQuiet
		})
		.from(userPreferences)
		.where(inArray(userPreferences.userId, userIds));
	const enabled = new Map(
		preferences
			.filter((row) => row.telegramNotifications)
			.map((row) => [row.userId, row.telegramQuiet])
	);
	const eligible = unique.filter((entry) => enabled.has(entry.userId));
	if (eligible.length === 0) return;
	const accounts = await db
		.select({
			userId: account.userId,
			chatId: account.accountId,
			providerId: account.providerId
		})
		.from(account)
		.where(
			and(
				inArray(account.userId, [...new Set(eligible.map((entry) => entry.userId))]),
				inArray(account.providerId, ['telegram-oidc', 'telegram'])
			)
		);
	const chatByUser = new Map<string, string>();
	for (const row of accounts) {
		if (row.providerId === 'telegram-oidc' || !chatByUser.has(row.userId)) {
			chatByUser.set(row.userId, row.chatId);
		}
	}
	const buttonSettings = await loadTelegramButtonSettings();
	const origins = getTelegramMirrorOrigins();
	const rows = eligible.flatMap((entry) => {
		const chatId = chatByUser.get(entry.userId);
		if (!chatId) return [];
		const imageUrl = absoluteHref(entry.imageUrl ?? null);
		const buttons = buildTelegramButtonRows({
			kind: entry.kind,
			listenHref: entry.listenHref,
			origins,
			settings: buttonSettings
		});
		return [
			{
				notificationId: entry.notificationId,
				userId: entry.userId,
				chatId,
				text: buildTelegramNotificationText(entry, imageUrl ? 1024 : 4000),
				buttonUrl: absoluteHref(entry.href),
				buttons,
				imageUrl,
				disableNotification: enabled.get(entry.userId) === true
			}
		];
	});
	if (rows.length === 0) return;
	for (let i = 0; i < rows.length; i += 500) {
		await db
			.insert(telegramDeliveries)
			.values(rows.slice(i, i + 500))
			.onConflictDoNothing();
	}
	scheduleTelegramFlush(0);
}

let activeFlush: Promise<void> | null = null;
let rerunRequested = false;
let wakeupTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleTelegramFlush(delayMs = 0): void {
	if (wakeupTimer) clearTimeout(wakeupTimer);
	wakeupTimer = setTimeout(
		() => {
			wakeupTimer = null;
			void flushTelegramQueue();
		},
		Math.max(0, delayMs)
	);
	wakeupTimer.unref?.();
}

export async function flushTelegramQueue(): Promise<void> {
	if (activeFlush) {
		rerunRequested = true;
		return activeFlush;
	}
	activeFlush = (async () => {
		try {
			do {
				rerunRequested = false;
				await drainDueTelegramDeliveries();
			} while (rerunRequested);
		} finally {
			activeFlush = null;
			if (rerunRequested) scheduleTelegramFlush(0);
		}
	})();
	return activeFlush;
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function delayChatPending(chatId: string, until: Date): Promise<void> {
	await db
		.update(telegramDeliveries)
		.set({ nextAttemptAt: until })
		.where(
			and(
				eq(telegramDeliveries.chatId, chatId),
				eq(telegramDeliveries.status, 'pending'),
				lt(telegramDeliveries.nextAttemptAt, until)
			)
		);
}

type TelegramDeliveryRow = typeof telegramDeliveries.$inferSelect;

function replyMarkupFor(
	row: TelegramDeliveryRow
): { inline_keyboard: TelegramInlineKeyboard } | undefined {
	// New rows always store an array (possibly empty); null means a legacy row
	// created before configurable mirror buttons and falls back to button_url.
	if (Array.isArray(row.buttons)) {
		return row.buttons.length > 0 ? { inline_keyboard: row.buttons } : undefined;
	}
	return row.buttonUrl
		? {
				inline_keyboard: [[{ text: 'Открыть уведомление →', url: row.buttonUrl }]]
			}
		: undefined;
}

async function sendTelegramText(row: TelegramDeliveryRow): Promise<number | null> {
	const replyMarkup = replyMarkupFor(row);
	const sent = await telegramCall<TelegramMessage>('sendMessage', {
		chat_id: row.chatId,
		text: row.text,
		parse_mode: 'HTML',
		disable_notification: row.disableNotification,
		link_preview_options: { is_disabled: true },
		...(replyMarkup ? { reply_markup: replyMarkup } : {})
	});
	return telegramMessageIdFromResult(sent);
}

async function fetchNotificationPhoto(
	imageUrl: string
): Promise<{ blob: Blob; fileName: string } | null> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 15_000);
	try {
		const response = await fetch(imageUrl, { signal: controller.signal, redirect: 'follow' });
		if (!response.ok) {
			log.warn('Telegram photo download failed', response.status, imageUrl);
			return null;
		}
		const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
		if (!contentType.startsWith('image/')) {
			log.warn('Telegram photo has non-image content type', contentType, imageUrl);
			return null;
		}
		const buffer = await response.arrayBuffer();
		if (buffer.byteLength === 0 || buffer.byteLength > 10 * 1024 * 1024) {
			log.warn('Telegram photo has invalid size', buffer.byteLength, imageUrl);
			return null;
		}
		const extension = contentType.includes('png')
			? 'png'
			: contentType.includes('webp')
				? 'webp'
				: contentType.includes('gif')
					? 'gif'
					: 'jpg';
		return {
			blob: new Blob([buffer], { type: contentType }),
			fileName: 'notification.' + extension
		};
	} catch (error) {
		log.warn('Telegram photo download error', error);
		return null;
	} finally {
		clearTimeout(timer);
	}
}

async function sendTelegramPhoto(
	row: TelegramDeliveryRow,
	imageUrl: string
): Promise<number | null> {
	const cacheKey = createHash('sha256').update(imageUrl).digest('hex');
	const replyMarkup = replyMarkupFor(row);
	const [cached] = await db
		.select({ fileId: telegramFileCache.fileId })
		.from(telegramFileCache)
		.where(eq(telegramFileCache.cacheKey, cacheKey))
		.limit(1);
	if (cached) {
		try {
			const sent = await telegramCall<TelegramMessage>('sendPhoto', {
				chat_id: row.chatId,
				photo: cached.fileId,
				caption: row.text,
				parse_mode: 'HTML',
				disable_notification: row.disableNotification,
				...(replyMarkup ? { reply_markup: replyMarkup } : {})
			});
			log.info('Reused cached Telegram photo file_id', cacheKey.slice(0, 8));
			return telegramMessageIdFromResult(sent);
		} catch (error) {
			if (!(error instanceof TelegramApiError && error.status === 400)) throw error;
			log.warn('Cached Telegram photo file_id rejected; re-uploading', error.description);
			await db.delete(telegramFileCache).where(eq(telegramFileCache.cacheKey, cacheKey));
		}
	}
	const photo = await fetchNotificationPhoto(imageUrl);
	if (!photo) {
		log.warn('Telegram photo unavailable; sending text-only fallback');
		return sendTelegramText(row);
	}
	try {
		const sent = await telegramUploadPhoto({
			chatId: row.chatId,
			photo: photo.blob,
			fileName: photo.fileName,
			caption: row.text,
			parseMode: 'HTML',
			disableNotification: row.disableNotification,
			replyMarkup
		});
		const fileId = (sent?.photo ?? [])
			.map((size) => size.file_id)
			.filter(Boolean)
			.at(-1);
		if (fileId) {
			try {
				await db
					.insert(telegramFileCache)
					.values({ cacheKey, fileId })
					.onConflictDoUpdate({
						target: telegramFileCache.cacheKey,
						set: { fileId, updatedAt: new Date() }
					});
			} catch (error) {
				// The message is already sent; a cache write failure must not mark
				// the delivery as failed and trigger a duplicate send.
				log.warn('Telegram photo cache write failed after send', error);
			}
		} else {
			log.warn('Telegram did not return a photo file_id; message sent without cache');
		}
		return telegramMessageIdFromResult(sent);
	} catch (error) {
		if (error instanceof TelegramApiError && error.status === 400) {
			log.warn('Telegram photo send rejected; sending text-only fallback', error.description);
			return sendTelegramText(row);
		}
		throw error;
	}
}

async function drainDueTelegramDeliveries(): Promise<void> {
	if (!isTelegramNotificationsConfigured()) {
		log.warn('TELEGRAM_BOT_TOKEN is not configured; Telegram queue is waiting');
		return;
	}
	while (true) {
		const [row] = await db
			.select()
			.from(telegramDeliveries)
			.where(
				and(
					eq(telegramDeliveries.status, 'pending'),
					lte(telegramDeliveries.nextAttemptAt, new Date())
				)
			)
			.orderBy(asc(telegramDeliveries.createdAt), asc(telegramDeliveries.id))
			.limit(1);
		if (!row) break;
		try {
			const messageId = row.imageUrl
				? await sendTelegramPhoto(row, row.imageUrl)
				: await sendTelegramText(row);
			if (messageId === null) {
				log.warn('Telegram send succeeded without message_id; deletion unavailable', row.id);
			}
			const updated = await db
				.update(telegramDeliveries)
				.set({
					status: 'sent',
					sentAt: new Date(),
					attempts: row.attempts + 1,
					lastError: null,
					telegramMessageId: messageId
				})
				.where(and(eq(telegramDeliveries.id, row.id), eq(telegramDeliveries.status, 'pending')))
				.returning({ id: telegramDeliveries.id });
			if (updated.length === 0) {
				// The campaign was deleted while Telegram was sending. The delivery row
				// is gone (or cancelled), so remove the just-sent message as well.
				if (messageId !== null) {
					log.info('Telegram delivery cancelled during send; deleting message', messageId);
					scheduleTelegramMessageDeletions([{ chatId: row.chatId, messageId }]);
				}
				await sleep(GLOBAL_GAP_MS);
				continue;
			}
			await delayChatPending(row.chatId, new Date(Date.now() + CHAT_GAP_MS));
			await sleep(GLOBAL_GAP_MS);
		} catch (error) {
			const attempts = row.attempts + 1;
			const description = error instanceof Error ? error.message : String(error);
			if (error instanceof TelegramApiError && error.status === 429) {
				const waitMs = Math.max(1, error.retryAfter ?? 5) * 1000 + 100;
				const until = new Date(Date.now() + waitMs);
				await db
					.update(telegramDeliveries)
					.set({ attempts, nextAttemptAt: until, lastError: description })
					.where(and(eq(telegramDeliveries.id, row.id), eq(telegramDeliveries.status, 'pending')));
				await delayChatPending(row.chatId, until);
				log.warn('Telegram rate limit; retry scheduled', error.retryAfter);
				continue;
			}
			const terminal =
				(error instanceof TelegramApiError && (error.status === 400 || error.status === 403)) ||
				attempts >= MAX_ATTEMPTS;
			await db
				.update(telegramDeliveries)
				.set({
					attempts,
					status: terminal ? 'failed' : 'pending',
					nextAttemptAt: terminal
						? row.nextAttemptAt
						: new Date(Date.now() + Math.min(300_000, 5000 * 2 ** (attempts - 1))),
					lastError: description
				})
				.where(and(eq(telegramDeliveries.id, row.id), eq(telegramDeliveries.status, 'pending')));
			log.warn('Telegram send failed', description);
		}
	}
	const [next] = await db
		.select({ nextAttemptAt: telegramDeliveries.nextAttemptAt })
		.from(telegramDeliveries)
		.where(eq(telegramDeliveries.status, 'pending'))
		.orderBy(asc(telegramDeliveries.nextAttemptAt))
		.limit(1);
	if (next) {
		scheduleTelegramFlush(Math.max(0, next.nextAttemptAt.getTime() - Date.now()));
	}
}

export interface TelegramMessageDeletionTarget {
	chatId: string;
	messageId: number;
}

const pendingTelegramDeletions: TelegramMessageDeletionTarget[] = [];
const pendingTelegramDeletionKeys = new Set<string>();
let telegramDeletionTimer: ReturnType<typeof setTimeout> | null = null;
let activeDeletionFlush: Promise<void> | null = null;

function telegramDeletionKey(target: TelegramMessageDeletionTarget): string {
	return target.chatId + ':' + target.messageId;
}

function scheduleTelegramDeletionFlush(delayMs = 0): void {
	if (activeDeletionFlush || telegramDeletionTimer) return;
	telegramDeletionTimer = setTimeout(
		() => {
			telegramDeletionTimer = null;
			void flushTelegramMessageDeletions();
		},
		Math.max(0, delayMs)
	);
	telegramDeletionTimer.unref?.();
}

/** Queue best-effort Telegram deleteMessage calls after the DB transaction committed. */
export function scheduleTelegramMessageDeletions(
	targets: readonly TelegramMessageDeletionTarget[]
): void {
	for (const target of targets) {
		if (!target.chatId.trim() || !Number.isSafeInteger(target.messageId) || target.messageId <= 0) {
			continue;
		}
		const key = telegramDeletionKey(target);
		if (pendingTelegramDeletionKeys.has(key)) continue;
		pendingTelegramDeletionKeys.add(key);
		pendingTelegramDeletions.push({ chatId: target.chatId, messageId: target.messageId });
	}
	if (pendingTelegramDeletions.length > 0) scheduleTelegramDeletionFlush(0);
}

export async function flushTelegramMessageDeletions(): Promise<void> {
	if (activeDeletionFlush) return activeDeletionFlush;
	activeDeletionFlush = (async () => {
		try {
			await drainPendingTelegramDeletions();
		} finally {
			activeDeletionFlush = null;
			if (pendingTelegramDeletions.length > 0) scheduleTelegramDeletionFlush(0);
		}
	})();
	return activeDeletionFlush;
}

async function drainPendingTelegramDeletions(): Promise<void> {
	if (!isTelegramNotificationsConfigured()) {
		if (pendingTelegramDeletions.length > 0) {
			log.warn(
				'TELEGRAM_BOT_TOKEN is not configured; Telegram message deletion skipped',
				pendingTelegramDeletions.length
			);
		}
		pendingTelegramDeletions.length = 0;
		pendingTelegramDeletionKeys.clear();
		return;
	}
	while (pendingTelegramDeletions.length > 0) {
		const target = pendingTelegramDeletions.shift();
		if (!target) break;
		const key = telegramDeletionKey(target);
		let failedAttempts = 0;
		try {
			while (true) {
				try {
					const deleted = await deleteTelegramMessage(target.chatId, target.messageId);
					if (!deleted) {
						log.warn('Telegram deleteMessage returned false', target.messageId);
					}
					break;
				} catch (error) {
					failedAttempts += 1;
					const delayMs = telegramDeleteRetryDelayMs({
						status: error instanceof TelegramApiError ? error.status : 0,
						retryAfterSeconds: error instanceof TelegramApiError ? error.retryAfter : null,
						failedAttempts
					});
					if (delayMs === null) {
						log.warn(
							'Telegram deleteMessage skipped',
							target.messageId,
							error instanceof Error ? error.message : String(error)
						);
						break;
					}
					await sleep(delayMs);
				}
			}
		} finally {
			pendingTelegramDeletionKeys.delete(key);
		}
		if (pendingTelegramDeletions.length > 0) await sleep(GLOBAL_GAP_MS);
	}
}
