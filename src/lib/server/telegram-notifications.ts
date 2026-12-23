import { env } from '$env/dynamic/private';
import { and, asc, eq, inArray, lt, lte } from 'drizzle-orm';
import { createLogger } from '$lib/logger';
import { db } from './db';
import { account } from './db/auth.schema';
import { telegramDeliveries, userPreferences } from './db/schema';
import { TelegramApiError, telegramCall } from './telegram/api';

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
}

function siteOrigin(): string {
	const origin = env.ORIGIN?.trim();
	if (origin) return origin.replace(/\/$/, '');
	const host = env.APP_HOST?.trim();
	if (host) return 'https://' + host.replace(/^https?:\/\//, '').replace(/\/$/, '');
	return '';
}

function absoluteHref(href: string | null): string | null {
	if (!href) return null;
	const value = href.trim();
	if (!value) return null;
	if (/^(https?:|tg:)/i.test(value)) return value;
	const origin = siteOrigin();
	if (value.startsWith('/') && origin) return origin + value;
	return value;
}

function escapeTelegramHtml(value: string): string {
	return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeTelegramAttr(value: string): string {
	return escapeTelegramHtml(value).replace(/"/g, '&quot;');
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

export function buildTelegramNotificationText(input: {
	kind?: string;
	title: string | null;
	body: string | null;
	href: string | null;
}): string {
	const rawTitle = input.title?.trim() || 'Новое уведомление';
	const title = rawTitle.slice(0, 255);
	const href = absoluteHref(input.href);
	const link = href ? `<a href="${escapeTelegramAttr(href)}">Открыть уведомление →</a>` : null;
	const render = (bodyText: string): string => {
		const parts = [`${telegramEmoji(input.kind, title)} <b>${escapeTelegramHtml(title)}</b>`];
		if (bodyText) parts.push(escapeTelegramHtml(bodyText));
		if (link) parts.push(link);
		return parts.join('\n\n');
	};
	let bodyText = input.body?.trim() ?? '';
	let text = render(bodyText);
	while (text.length > 4000 && bodyText.length > 0) {
		bodyText = bodyText.slice(0, Math.max(0, Math.floor(bodyText.length * 0.8))).trimEnd();
		text = render(bodyText ? bodyText + '…' : '');
	}
	if (text.length > 4000) text = text.slice(0, 3999) + '…';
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
	const rows = eligible.flatMap((entry) => {
		const chatId = chatByUser.get(entry.userId);
		if (!chatId) return [];
		return [
			{
				notificationId: entry.notificationId,
				userId: entry.userId,
				chatId,
				text: buildTelegramNotificationText(entry),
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
			await telegramCall('sendMessage', {
				chat_id: row.chatId,
				text: row.text,
				parse_mode: 'HTML',
				disable_notification: row.disableNotification,
				link_preview_options: { is_disabled: true }
			});
			await db
				.update(telegramDeliveries)
				.set({
					status: 'sent',
					sentAt: new Date(),
					attempts: row.attempts + 1,
					lastError: null
				})
				.where(eq(telegramDeliveries.id, row.id));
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
					.where(eq(telegramDeliveries.id, row.id));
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
				.where(eq(telegramDeliveries.id, row.id));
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
