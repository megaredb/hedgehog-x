/** Extract a positive integer Telegram message_id from an API result. */
export function telegramMessageIdFromResult(result: unknown): number | null {
	if (!result || typeof result !== 'object' || Array.isArray(result)) return null;
	const messageId = (result as { message_id?: unknown }).message_id;
	return typeof messageId === 'number' && Number.isSafeInteger(messageId) && messageId > 0
		? messageId
		: null;
}

export const MAX_TELEGRAM_DELETE_ATTEMPTS = 2;

export interface TelegramDeleteRetryInput {
	status: number | null;
	retryAfterSeconds: number | null;
	failedAttempts: number;
	maxAttempts?: number;
}

/**
 * Best-effort deleteMessage policy: 400/403/other 4xx are terminal (already gone,
 * too old, blocked, or no access), 429 waits retry_after, and network/5xx get one
 * short retry. Returns the delay before the next attempt, or null to give up.
 */
export function telegramDeleteRetryDelayMs(input: TelegramDeleteRetryInput): number | null {
	const maxAttempts = input.maxAttempts ?? MAX_TELEGRAM_DELETE_ATTEMPTS;
	if (input.failedAttempts >= maxAttempts) return null;
	if (input.status === 429) {
		return Math.max(1, Math.ceil(input.retryAfterSeconds ?? 5)) * 1000;
	}
	if (input.status === null || input.status === 0 || input.status >= 500) return 500;
	return null;
}
