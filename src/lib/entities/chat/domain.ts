/** Generic chat rates, slow mode, mutes and text validation. No broadcast imports. */
export const MAX_CHAT_LENGTH = 500;
export const CHAT_RATE_LIMIT = 5;
export const CHAT_RATE_WINDOW_MS = 10_000;
export const CHAT_SLOW_MODE_OPTIONS = [0, 5, 15, 30, 60] as const;
export type ChatSlowModeSeconds = (typeof CHAT_SLOW_MODE_OPTIONS)[number];
export const MUTE_DURATIONS_MINUTES = [5, 15] as const;
export type MuteDurationMinutes = (typeof MUTE_DURATIONS_MINUTES)[number] | null;

export function normalizeSlowModeSeconds(value: unknown): ChatSlowModeSeconds {
	const num = Number(value);
	return (CHAT_SLOW_MODE_OPTIONS as readonly number[]).includes(num)
		? (num as ChatSlowModeSeconds)
		: 0;
}

export function isMuteActive(
	mute: { expiresAt: Date | null; createdAt?: Date | null },
	endedAt: Date | null,
	now = new Date()
): boolean {
	if (mute.expiresAt !== null) {
		return mute.expiresAt.getTime() > now.getTime();
	}
	// Null expiresAt means "until the room ends"; if issued after end, keep until unmuted.
	if (!endedAt) return true;
	if (mute.createdAt && mute.createdAt.getTime() < endedAt.getTime()) {
		return now.getTime() < endedAt.getTime();
	}
	return true;
}

export function isProtectedFromMute(
	targetUserId: string,
	targetRole: string | null | undefined,
	ownerUserId: string | null
): boolean {
	if (ownerUserId && targetUserId === ownerUserId) return true;
	return targetRole === 'admin' || targetRole === 'author';
}

export function slowModeRemainingSeconds(
	lastSentAt: Date | null,
	slowModeSeconds: number,
	now = new Date()
): number {
	if (!lastSentAt || slowModeSeconds <= 0) return 0;
	const elapsedMs = Math.max(0, now.getTime() - lastSentAt.getTime());
	const requiredMs = slowModeSeconds * 1000;
	if (elapsedMs >= requiredMs) return 0;
	return Math.ceil((requiredMs - elapsedMs) / 1000);
}

export type ChatValidationError = 'empty' | 'too_long' | 'invalid_link';

export interface ChatValidationResult {
	text: string;
	error: ChatValidationError | null;
}

/** Validate text and links against the room's own link allowlist. */
export function validateChatBodyForHosts(
	body: unknown,
	allowedHosts: Iterable<string>
): ChatValidationResult {
	if (typeof body !== 'string') return { text: '', error: 'empty' };
	const text = [...body]
		.filter((char) => {
			const code = char.charCodeAt(0);
			return code === 9 || code === 10 || code === 13 || code >= 32;
		})
		.join('')
		.trim();
	if (!text) return { text: '', error: 'empty' };
	if (text.length > MAX_CHAT_LENGTH) return { text, error: 'too_long' };
	const hosts = [...allowedHosts].map((host) => host.toLowerCase());
	const links = text.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
	for (const raw of links) {
		try {
			const url = new URL(raw);
			const host = url.hostname.toLowerCase();
			if (!hosts.some((allowed) => host === allowed || host.endsWith('.' + allowed))) {
				return { text, error: 'invalid_link' };
			}
		} catch {
			return { text, error: 'invalid_link' };
		}
	}
	return { text, error: null };
}
