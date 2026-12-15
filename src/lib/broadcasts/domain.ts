import strings from '$lib/constants/strings';

export const MAX_CHAT_LENGTH = 500;
export const CHAT_RATE_LIMIT = 5;
export const CHAT_RATE_WINDOW_MS = 10_000;
export const CHAT_SLOW_MODE_OPTIONS = [0, 5, 15, 30, 60] as const;
export type ChatSlowModeSeconds = (typeof CHAT_SLOW_MODE_OPTIONS)[number];
export const MUTE_DURATIONS_MINUTES = [5, 15] as const;
export type MuteDurationMinutes = (typeof MUTE_DURATIONS_MINUTES)[number] | null;

export interface BroadcastPinnedMessage {
	id: string;
	userId: string | null;
	name: string;
	body: string;
	createdAt: string;
}

export interface BroadcastChatMuteEntry {
	userId: string;
	name: string;
	image: string | null;
	expiresAt: string | null;
	createdAt: string;
}

export interface MyBroadcastMute {
	expiresAt: string | null;
	untilEnd: boolean;
}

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
	// Null expiresAt means "until the broadcast ends"; if issued after end, keep until unmuted.
	if (!endedAt) return true;
	if (mute.createdAt && mute.createdAt.getTime() < endedAt.getTime()) {
		return now.getTime() < endedAt.getTime();
	}
	return true;
}

export function isProtectedFromMute(
	targetUserId: string,
	targetRole: string | null | undefined,
	hostUserId: string | null
): boolean {
	if (hostUserId && targetUserId === hostUserId) return true;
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
export const ALLOWED_CHAT_LINK_HOSTS = [
	't.me',
	'telegram.me',
	'telegram.org',
	'boosty.to',
	'discord.gg',
	'discord.com',
	'hedgehog-inc.one',
	'hedgehog-inc.ru'
];

export type BroadcastKind = 'scheduled' | 'live' | 'ended' | 'published';
export type ChatSubscriptionStatus = 'none' | 'active' | 'lifetime';

/** Shared shape for server, client cache and the broadcast page. */
export interface BroadcastChatMessage<TDate = Date | string> {
	id: string;
	userId: string | null;
	name: string;
	role?: string;
	avatar: string | null;
	body: string;
	createdAt: TDate;
	offsetSeconds: number;
	subscription: ChatSubscriptionStatus;
	replyToId?: string | null;
	replyToName?: string | null;
	replyToBody?: string | null;
	linkUrl?: string | null;
	linkTitle?: string | null;
	linkDescription?: string | null;
	linkImage?: string | null;
	taggedIllustrationIds?: string[];
	reactions?: Record<string, number>;
	myReaction?: string | null;
}

export interface BroadcastState {
	id: string;
	chapterId: string;
	title: string;
	description: string | null;
	coverUrl: string | null;
	coverBlurhash: string | null;
	volumeBlurhash: string | null;
	scheduledStartAt: Date;
	startedAt: Date | null;
	endedAt: Date | null;
	saveRecording: boolean;
	publishAfterEnd: boolean;
	chatEnabled: boolean;
	chatSlowModeSeconds?: number;
	pinnedMessageId?: string | null;
	publishedAt: Date | null;
	/** Owner of a subscriber-hosted broadcast; null for official broadcasts. */
	hostUserId: string | null;
	hostName: string | null;
	/** Host-controlled playback override; null means the classic startedAt timeline. */
	playbackPositionSeconds: number | null;
	playbackUpdatedAt: Date | null;
	playbackPlaying: boolean;
	activeIllustrationId: string | null;
	versionId: string;
	versionTitle: string | null;
	chapterTitle: string;
	volumeTitle: string;
	bookTitle: string;
	audioUrl: string;
	durationSeconds: number;
	volumeId: string;
	bookId: string;
}

export function broadcastKind(state: BroadcastState, now = new Date()): BroadcastKind {
	if (state.publishedAt && state.endedAt) return 'published';
	if (state.endedAt) return 'ended';
	if (state.startedAt) {
		if (state.hostUserId) {
			const position = broadcastPlaybackPosition(state, now);
			if (position !== null) {
				if (position >= state.durationSeconds) return state.publishedAt ? 'published' : 'ended';
				return 'live';
			}
		}
		if (now.getTime() < state.startedAt.getTime() + state.durationSeconds * 1000) {
			return 'live';
		}
		return state.publishedAt ? 'published' : 'ended';
	}
	return 'scheduled';
}

/** Current playback position for host-controlled broadcasts, or null for timeline-synced ones. */
export function broadcastPlaybackPosition(state: BroadcastState, now = new Date()): number | null {
	if (state.playbackPositionSeconds === null || !state.playbackUpdatedAt) return null;
	const base = Math.max(0, state.playbackPositionSeconds);
	const elapsed = state.playbackPlaying
		? Math.max(0, (now.getTime() - state.playbackUpdatedAt.getTime()) / 1000)
		: 0;
	return Math.min(state.durationSeconds, base + elapsed);
}

export interface LiveBroadcastResumeTrack {
	broadcastLive?: unknown;
	broadcastHost?: unknown;
	broadcastStartedAt?: unknown;
	broadcastPlaybackPosition?: unknown;
	broadcastPlaybackUpdatedAt?: unknown;
	broadcastPlaybackPlaying?: unknown;
	clockSkewMs?: unknown;
	duration?: unknown;
}

/**
 * Computes the server-aligned live offset when resuming playback. Returns `null`
 * for non-live tracks and for the broadcast host, who owns the live timeline
 * and must not be snapped back to `startedAt` on play/resume.
 */
export function resolveLiveBroadcastResumeOffset(
	track: LiveBroadcastResumeTrack | null | undefined,
	nowMs = Date.now()
): number | null {
	if (!track?.broadcastLive || track.broadcastHost) return null;
	const clockSkewMs =
		typeof track.clockSkewMs === 'number' && Number.isFinite(track.clockSkewMs)
			? track.clockSkewMs
			: 0;
	const duration =
		typeof track.duration === 'number' && Number.isFinite(track.duration) && track.duration > 0
			? track.duration
			: Infinity;
	const playbackPos =
		typeof track.broadcastPlaybackPosition === 'number' &&
		Number.isFinite(track.broadcastPlaybackPosition)
			? track.broadcastPlaybackPosition
			: null;
	const playbackUpdatedAt =
		typeof track.broadcastPlaybackUpdatedAt === 'number' &&
		Number.isFinite(track.broadcastPlaybackUpdatedAt) &&
		track.broadcastPlaybackUpdatedAt > 0
			? track.broadcastPlaybackUpdatedAt
			: null;
	if (playbackPos !== null && playbackUpdatedAt !== null) {
		const base = Math.max(0, playbackPos);
		const elapsed = track.broadcastPlaybackPlaying
			? Math.max(0, (nowMs - clockSkewMs - playbackUpdatedAt) / 1000)
			: 0;
		const offset = Math.max(0, base + elapsed);
		return offset < duration ? offset : null;
	}
	const startedAt = Number(track.broadcastStartedAt);
	if (Number.isFinite(startedAt) && startedAt > 0) {
		const offset = Math.max(0, (nowMs - clockSkewMs - startedAt) / 1000);
		return offset < duration ? offset : null;
	}
	return null;
}

export function canReplay(state: BroadcastState): boolean {
	return Boolean(state.endedAt && state.publishedAt && state.saveRecording);
}

export const CHAT_EARLY_OPEN_MS = 60 * 60 * 1000;

/** Chat is open during the broadcast and one hour before a scheduled start. */
export function isBroadcastChatOpen(state: BroadcastState, now = new Date()): boolean {
	if (!state.chatEnabled) return false;
	const kind = broadcastKind(state, now);
	if (kind === 'live') return true;
	if (kind === 'published') return canReplay(state);
	if (kind === 'scheduled') {
		return state.scheduledStartAt.getTime() - now.getTime() <= CHAT_EARLY_OPEN_MS;
	}
	return false;
}

export function canJoinLive(state: BroadcastState, now = new Date()): boolean {
	return broadcastKind(state, now) === 'live';
}

export function allowedChatHosts(currentHost?: string): Set<string> {
	const hosts = new Set(ALLOWED_CHAT_LINK_HOSTS);
	if (currentHost) {
		const host = currentHost.split(':')[0]?.toLowerCase();
		if (host) hosts.add(host);
	}
	return hosts;
}

export type ChatValidationError = 'empty' | 'too_long' | 'invalid_link';

export interface ChatValidationResult {
	text: string;
	error: ChatValidationError | null;
}

/** Validates text and exposes a machine-readable reason for the UI. */
export function validateChatBodyDetailed(
	body: unknown,
	currentHost?: string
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
	const hosts = allowedChatHosts(currentHost);
	const links = text.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
	for (const raw of links) {
		try {
			const url = new URL(raw);
			const host = url.hostname.toLowerCase();
			if (![...hosts].some((allowed) => host === allowed || host.endsWith('.' + allowed))) {
				return { text, error: 'invalid_link' };
			}
		} catch {
			return { text, error: 'invalid_link' };
		}
	}
	return { text, error: null };
}

/** Validates text and permits links only to site/social hosts. */
export function validateChatBody(body: unknown, currentHost?: string): string | null {
	const result = validateChatBodyDetailed(body, currentHost);
	return result.error ? null : result.text;
}

export const MAX_COMMUNITY_BROADCAST_SCHEDULE_DAYS = 30;

/**
 * Validates that a scheduled broadcast start time is valid, strictly in the future
 * (unless allowPast is true for already-started broadcasts), and within optional maxDays.
 */
export function validateBroadcastScheduledStart(
	scheduled: Date | null,
	options?: { nowMs?: number; maxDays?: number; allowPast?: boolean }
): string | null {
	if (!scheduled || Number.isNaN(scheduled.getTime())) {
		return strings.helpers.broadcastInvalidStart;
	}
	if (options?.allowPast) return null;
	const nowMs = options?.nowMs ?? Date.now();
	if (scheduled.getTime() <= nowMs) {
		return strings.helpers.broadcastFutureStart;
	}
	if (options?.maxDays !== undefined) {
		if (scheduled.getTime() > nowMs + options.maxDays * 24 * 60 * 60 * 1000) {
			return `${strings.helpers.broadcastMaxDaysPrefix}${options.maxDays}${strings.helpers.broadcastMaxDaysSuffix}`;
		}
	}
	return null;
}
