import { createHash, randomUUID } from 'node:crypto';
import { and, asc, eq, gt, inArray, lt, lte, ne, notExists, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createLogger } from '$lib/shared/lib/logger';
import { db } from '$lib/server/db';
import { account } from '$lib/server/db/auth.schema';
import {
	telegramDeliveries,
	telegramFileCache,
	telegramMessageDeletions,
	userPreferences
} from '$lib/server/db/schema';
import {
	deleteTelegramMessage,
	TelegramApiError,
	telegramCall,
	telegramUploadPhoto,
	type TelegramMessage
} from '$lib/server/telegram/api';
import { loadTelegramButtonSettings } from '$lib/server/telegram-buttons';
import {
	buildTelegramButtonRows,
	type TelegramInlineKeyboard
} from '$lib/entities/notification/telegram-buttons';
import {
	telegramDeleteRetryDelayMs,
	telegramMessageIdFromResult
} from '$lib/entities/notification/telegram-message';

const log = createLogger('TelegramNotifications');
// Prefer SvelteKit's runtime env (it includes .env files in dev); tests and
// standalone scripts fall back to process.env when the virtual module is absent.
let env: Record<string, string | undefined> = process.env;
try {
	const dynamicPrivate = await import('$env/dynamic/private');
	if (dynamicPrivate?.env) env = dynamicPrivate.env as Record<string, string | undefined>;
} catch {
	// Standalone tsx/worker context.
}
const GLOBAL_GAP_MS = 45;
const CHAT_GAP_MS = 1100;
const MAX_ATTEMPTS = 5;
/** A claimed delivery stays leased until this deadline; a crashed worker's row is re-claimable after it. */
export const TELEGRAM_DELIVERY_LEASE_MS = 2 * 60 * 1000;
const DELETION_CLAIM_MS = 60 * 1000;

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
	kickTelegramFlush();
}

export interface TelegramFlushResult {
	sent: number;
	failed: number;
	retried: number;
	claimed: number;
	rateLimited: boolean;
}

export interface TelegramFlushOptions {
	maxIterations?: number;
	/** Test/worker hook: replaces the Telegram transport for a single drain. */
	send?: (row: TelegramDeliveryRow) => Promise<number | null>;
}

let activeFlush: Promise<TelegramFlushResult> | null = null;
let rerunRequested = false;

function emptyFlushResult(): TelegramFlushResult {
	return { sent: 0, failed: 0, retried: 0, claimed: 0, rateLimited: false };
}

function addFlushResult(target: TelegramFlushResult, part: TelegramFlushResult): void {
	target.sent += part.sent;
	target.failed += part.failed;
	target.retried += part.retried;
	target.claimed += part.claimed;
	target.rateLimited ||= part.rateLimited;
}

function kickTelegramFlush(): void {
	void flushTelegramQueue().catch((error) => log.error('Telegram queue flush crashed', error));
}

/**
 * Drains due Telegram deliveries with an atomic DB claim. Safe to call from
 * several processes/cron ticks at once: rows are leased with SKIP LOCKED and a
 * per-chat ordering guard, so two drains cannot send the same delivery.
 */
export async function flushTelegramQueue(
	options: TelegramFlushOptions = {}
): Promise<TelegramFlushResult> {
	if (activeFlush) {
		rerunRequested = true;
		return activeFlush;
	}
	const run = (async () => {
		const total = emptyFlushResult();
		try {
			do {
				rerunRequested = false;
				const part = await drainDueTelegramDeliveries(options);
				addFlushResult(total, part);
			} while (rerunRequested && !total.rateLimited);
			return total;
		} finally {
			activeFlush = null;
			if (rerunRequested && !total.rateLimited) kickTelegramFlush();
		}
	})();
	activeFlush = run;
	return run;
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

export type TelegramDeliveryRow = typeof telegramDeliveries.$inferSelect;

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

/** Atomically leases the next due delivery; exported for DB concurrency tests. */
export async function claimTelegramDelivery(
	leaseOwner: string,
	now: Date
): Promise<TelegramDeliveryRow | null> {
	return db.transaction(async (tx) => {
		const active = alias(telegramDeliveries, 'active');
		const earlier = alias(telegramDeliveries, 'earlier');
		const [candidate] = await tx
			.select({ id: telegramDeliveries.id })
			.from(telegramDeliveries)
			.where(
				and(
					or(
						and(
							eq(telegramDeliveries.status, 'pending'),
							lte(telegramDeliveries.nextAttemptAt, now)
						),
						and(
							eq(telegramDeliveries.status, 'sending'),
							lte(telegramDeliveries.leaseExpiresAt, now)
						)
					),
					notExists(
						tx
							.select({ one: sql`1` })
							.from(active)
							.where(
								and(
									eq(active.chatId, telegramDeliveries.chatId),
									eq(active.status, 'sending'),
									gt(active.leaseExpiresAt, now),
									ne(active.id, telegramDeliveries.id)
								)
							)
					),
					notExists(
						tx
							.select({ one: sql`1` })
							.from(earlier)
							.where(
								and(
									eq(earlier.chatId, telegramDeliveries.chatId),
									inArray(earlier.status, ['pending', 'sending']),
									ne(earlier.id, telegramDeliveries.id),
									or(
										lt(earlier.createdAt, telegramDeliveries.createdAt),
										and(
											eq(earlier.createdAt, telegramDeliveries.createdAt),
											lt(earlier.id, telegramDeliveries.id)
										)
									)
								)
							)
					)
				)
			)
			.orderBy(asc(telegramDeliveries.createdAt), asc(telegramDeliveries.id))
			.limit(1)
			.for('update', { skipLocked: true });
		if (!candidate) return null;
		const [claimed] = await tx
			.update(telegramDeliveries)
			.set({
				status: 'sending',
				leaseOwner,
				leaseExpiresAt: new Date(now.getTime() + TELEGRAM_DELIVERY_LEASE_MS),
				attempts: sql`${telegramDeliveries.attempts} + 1`
			})
			.where(eq(telegramDeliveries.id, candidate.id))
			.returning();
		return claimed ?? null;
	});
}

async function sendDefaultTelegramDelivery(row: TelegramDeliveryRow): Promise<number | null> {
	return row.imageUrl ? sendTelegramPhoto(row, row.imageUrl) : sendTelegramText(row);
}

async function drainDueTelegramDeliveries(
	options: TelegramFlushOptions = {}
): Promise<TelegramFlushResult> {
	const result = emptyFlushResult();
	if (!isTelegramNotificationsConfigured() && !options.send) {
		log.warn('TELEGRAM_BOT_TOKEN is not configured; Telegram queue is waiting');
		return result;
	}
	const maxIterations = Math.max(1, Math.min(1000, options.maxIterations ?? 25));
	const sendRow = options.send ?? sendDefaultTelegramDelivery;
	for (let iteration = 0; iteration < maxIterations; iteration += 1) {
		const now = new Date();
		const leaseOwner = 'telegram-' + process.pid + '-' + randomUUID().slice(0, 12);
		const row = await claimTelegramDelivery(leaseOwner, now);
		if (!row) break;
		result.claimed += 1;
		const leaseWhere = and(
			eq(telegramDeliveries.id, row.id),
			eq(telegramDeliveries.status, 'sending'),
			eq(telegramDeliveries.leaseOwner, leaseOwner)
		);
		try {
			const messageId = await sendRow(row);
			if (messageId === null) {
				log.warn('Telegram send succeeded without message_id; deletion unavailable', row.id);
			}
			const updated = await db
				.update(telegramDeliveries)
				.set({
					status: 'sent',
					sentAt: new Date(),
					lastError: null,
					telegramMessageId: messageId,
					leaseOwner: null,
					leaseExpiresAt: null
				})
				.where(leaseWhere)
				.returning({ id: telegramDeliveries.id });
			if (updated.length === 0) {
				// The campaign was deleted (or cancelled) while Telegram was sending.
				// Rows cascade-delete with the notification; only delete the message
				// when the delivery is gone or explicitly cancelled — not when the
				// lease was merely lost to another active worker.
				const [still] = await db
					.select({ status: telegramDeliveries.status })
					.from(telegramDeliveries)
					.where(eq(telegramDeliveries.id, row.id))
					.limit(1);
				if (messageId !== null && (!still || still.status === 'cancelled')) {
					log.info('Telegram delivery cancelled during send; deleting message', messageId);
					await scheduleTelegramMessageDeletions([{ chatId: row.chatId, messageId }]);
				}
				await sleep(GLOBAL_GAP_MS);
				continue;
			}
			result.sent += 1;
			await delayChatPending(row.chatId, new Date(Date.now() + CHAT_GAP_MS));
			await sleep(GLOBAL_GAP_MS);
		} catch (error) {
			const attempts = row.attempts;
			const description = error instanceof Error ? error.message : String(error);
			if (error instanceof TelegramApiError && error.status === 429) {
				const waitMs = Math.max(1, error.retryAfter ?? 5) * 1000 + 100;
				const until = new Date(Date.now() + waitMs);
				await db
					.update(telegramDeliveries)
					.set({
						status: 'pending',
						attempts,
						nextAttemptAt: until,
						lastError: description,
						leaseOwner: null,
						leaseExpiresAt: null
					})
					.where(leaseWhere);
				// A 429 is a global Telegram limit: pause every pending row until
				// the retry-after deadline, not just the current chat.
				await db
					.update(telegramDeliveries)
					.set({ nextAttemptAt: until })
					.where(
						and(
							eq(telegramDeliveries.status, 'pending'),
							lt(telegramDeliveries.nextAttemptAt, until)
						)
					);
				result.retried += 1;
				result.rateLimited = true;
				log.warn('Telegram rate limit; retry scheduled', error.retryAfter);
				break;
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
						: new Date(Date.now() + Math.min(300_000, 5000 * 2 ** Math.max(0, attempts - 1))),
					lastError: description,
					leaseOwner: null,
					leaseExpiresAt: null
				})
				.where(leaseWhere);
			if (terminal) result.failed += 1;
			else result.retried += 1;
			log.warn('Telegram send failed', description);
		}
	}
	return result;
}

export interface TelegramMessageDeletionTarget {
	chatId: string;
	messageId: number;
}

let activeDeletionFlush: Promise<void> | null = null;
let rerunDeletionRequested = false;

function kickTelegramDeletionFlush(): void {
	void flushTelegramMessageDeletions().catch((error) =>
		log.error('Telegram deletion queue flush crashed', error)
	);
}

/** Persist Telegram deleteMessage targets after the DB transaction committed. */
export async function scheduleTelegramMessageDeletions(
	targets: readonly TelegramMessageDeletionTarget[]
): Promise<void> {
	const rows = targets.flatMap((target) => {
		if (!target.chatId.trim() || !Number.isSafeInteger(target.messageId) || target.messageId <= 0) {
			return [];
		}
		return [{ chatId: target.chatId, messageId: target.messageId }];
	});
	if (rows.length === 0) return;
	await db.insert(telegramMessageDeletions).values(rows).onConflictDoNothing();
	kickTelegramDeletionFlush();
}

export async function flushTelegramMessageDeletions(
	options: { maxIterations?: number } = {}
): Promise<void> {
	if (activeDeletionFlush) {
		rerunDeletionRequested = true;
		return activeDeletionFlush;
	}
	const run = (async () => {
		try {
			do {
				rerunDeletionRequested = false;
				await drainPendingTelegramDeletions(options.maxIterations ?? 25);
			} while (rerunDeletionRequested);
		} finally {
			activeDeletionFlush = null;
			if (rerunDeletionRequested) kickTelegramDeletionFlush();
		}
	})();
	activeDeletionFlush = run;
	return run;
}

async function drainPendingTelegramDeletions(maxIterations: number): Promise<void> {
	if (!isTelegramNotificationsConfigured()) {
		log.warn('TELEGRAM_BOT_TOKEN is not configured; Telegram message deletions are waiting');
		return;
	}
	for (let iteration = 0; iteration < maxIterations; iteration += 1) {
		const now = new Date();
		const [due] = await db
			.select()
			.from(telegramMessageDeletions)
			.where(lte(telegramMessageDeletions.nextAttemptAt, now))
			.orderBy(asc(telegramMessageDeletions.nextAttemptAt), asc(telegramMessageDeletions.createdAt))
			.limit(1);
		if (!due) break;
		// Optimistic claim: push nextAttemptAt forward so a parallel drain skips it.
		const [target] = await db
			.update(telegramMessageDeletions)
			.set({ nextAttemptAt: new Date(now.getTime() + DELETION_CLAIM_MS) })
			.where(
				and(
					eq(telegramMessageDeletions.id, due.id),
					lte(telegramMessageDeletions.nextAttemptAt, now)
				)
			)
			.returning();
		if (!target) continue;
		try {
			const deleted = await deleteTelegramMessage(target.chatId, target.messageId);
			if (!deleted) log.warn('Telegram deleteMessage returned false', target.messageId);
			await db.delete(telegramMessageDeletions).where(eq(telegramMessageDeletions.id, target.id));
		} catch (error) {
			const failedAttempts = target.attempts + 1;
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
				await db.delete(telegramMessageDeletions).where(eq(telegramMessageDeletions.id, target.id));
			} else {
				await db
					.update(telegramMessageDeletions)
					.set({
						attempts: failedAttempts,
						nextAttemptAt: new Date(Date.now() + delayMs),
						lastError: error instanceof Error ? error.message : String(error)
					})
					.where(eq(telegramMessageDeletions.id, target.id));
			}
		}
		await sleep(GLOBAL_GAP_MS);
	}
}
