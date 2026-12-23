import strings from '$lib/constants/strings';
import type { BroadcastChatGif, BroadcastChatSticker } from './chat-assets';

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

/** A broadcast playlist entry: a snapshot of the chapter metadata and audio at save time. */
export interface BroadcastPlaylistItem {
	id: string;
	broadcastId: string;
	position: number;
	chapterId: string;
	versionId: string;
	title: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	audioUrl: string;
	durationSeconds: number;
	/** Enriched client-side by loadBroadcastState for the program list. */
	volumeCoverUrl?: string | null;
	volumeDurationSeconds?: number;
	createdAt: Date | string;
}

/** Immutable program-time segment: which audio part was actually played at which program second. */
export interface BroadcastTimelineSegment {
	id: string;
	broadcastId: string;
	itemId: string;
	programStartSeconds: number;
	programEndSeconds: number | null;
	audioStartSeconds: number;
	audioEndSeconds: number | null;
	playbackRate: number;
	createdAt: Date | string;
}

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
	taggedMomentKeys?: string[];
	editedAt?: TDate | null;
	sticker?: BroadcastChatSticker | null;
	gif?: BroadcastChatGif | null;
	reactions?: Record<string, number>;
	myReaction?: string | null;
}

export interface BroadcastState {
	id: string;
	/** Playlist ordered by `position`; empty only for legacy broadcasts without `broadcast_items` rows. */
	items: BroadcastPlaylistItem[];
	/** Currently playing item id (or the first item before the broadcast has started). */
	currentItemId: string | null;
	/** Sum of playlist item durations; falls back to `durationSeconds` for legacy rows. */
	programDurationSeconds: number;
	/** Program-time map of actually played audio (host broadcasts; official broadcast is materialized sequentially). */
	segments: BroadcastTimelineSegment[];
	/** Legacy chapter column kept for compatibility; with a playlist it mirrors the current item. */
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
	/** Start automatically at scheduledStartAt; false waits for a manual host/admin start. */
	autoStart: boolean;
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
	/** Host playback speed (0.25..2); each timeline segment snapshots the rate it played at. */
	playbackRate: number;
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

export const MIN_BROADCAST_PLAYBACK_RATE = 0.25;
export const MAX_BROADCAST_PLAYBACK_RATE = 2;

/** Clamp a host playback speed to the audioStore range; invalid values fall back to 1x. */
export function normalizeBroadcastPlaybackRate(value: unknown): number {
	const rate = Number(value);
	if (!Number.isFinite(rate)) return 1;
	return Math.min(MAX_BROADCAST_PLAYBACK_RATE, Math.max(MIN_BROADCAST_PLAYBACK_RATE, rate));
}

export interface BroadcastAutoStartDecision {
	/** Both official and host auto-starts count from the scheduled moment, not from the late request. */
	startedAt: Date;
	hostPlayback: {
		playbackPositionSeconds: 0;
		playbackUpdatedAt: Date;
		playbackPlaying: true;
	} | null;
}

/** Lazy auto-start is allowed only before start/end, when enabled and the timer has elapsed. */
export function resolveBroadcastAutoStart(
	state: BroadcastState,
	now = new Date()
): BroadcastAutoStartDecision | null {
	if (state.startedAt || state.endedAt) return null;
	if (state.autoStart === false) return null;
	const scheduledMs =
		state.scheduledStartAt instanceof Date
			? state.scheduledStartAt.getTime()
			: new Date(state.scheduledStartAt).getTime();
	if (!Number.isFinite(scheduledMs) || now.getTime() < scheduledMs) return null;
	const startedAt = new Date(scheduledMs);
	return {
		startedAt,
		hostPlayback: state.hostUserId
			? {
					playbackPositionSeconds: 0,
					playbackUpdatedAt: startedAt,
					playbackPlaying: true
				}
			: null
	};
}

/** Total broadcast duration across the playlist, with a fallback for legacy state/rows. */
export function getBroadcastProgramDuration(
	state: Pick<BroadcastState, 'programDurationSeconds' | 'durationSeconds'>
): number {
	const programDuration = Number(state.programDurationSeconds);
	if (Number.isFinite(programDuration) && programDuration >= 0) return programDuration;
	const duration = Number(state.durationSeconds);
	return Number.isFinite(duration) && duration > 0 ? duration : 0;
}

export function broadcastKind(state: BroadcastState, now = new Date()): BroadcastKind {
	if (state.publishedAt && state.endedAt) return 'published';
	if (state.endedAt) return 'ended';
	if (state.startedAt) {
		// Community-hosted broadcasts only end manually; playback may pause at the last item.
		if (state.hostUserId) return 'live';
		if (now.getTime() < state.startedAt.getTime() + getBroadcastProgramDuration(state) * 1000) {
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
	const rate = normalizeBroadcastPlaybackRate(state.playbackRate);
	const elapsed = state.playbackPlaying
		? Math.max(0, (now.getTime() - state.playbackUpdatedAt.getTime()) / 1000) * rate
		: 0;
	return Math.min(state.durationSeconds, base + elapsed);
}

/** Wall-clock program seconds since `startedAt` (`floor`), clamped to non-negative values. */
export function broadcastProgramTime(
	startedAt: Date | string | null | undefined,
	now: Date | string | number = new Date()
): number | null {
	if (!startedAt) return null;
	const startMs = startedAt instanceof Date ? startedAt.getTime() : new Date(startedAt).getTime();
	const nowMs =
		typeof now === 'number' ? now : now instanceof Date ? now.getTime() : new Date(now).getTime();
	if (!Number.isFinite(startMs) || !Number.isFinite(nowMs)) return null;
	return Math.max(0, Math.floor((nowMs - startMs) / 1000));
}

function broadcastItemDuration(item: BroadcastPlaylistItem): number {
	const duration = Number(item.durationSeconds);
	return Number.isFinite(duration) && duration > 0 ? duration : 0;
}

/** Stable playlist ordering by `position`, used by timeline helpers and rendering. */
export function sortBroadcastPlaylist(items: BroadcastPlaylistItem[]): BroadcastPlaylistItem[] {
	return [...items].sort((a, b) => {
		if (a.position !== b.position) return a.position - b.position;
		const aCreated =
			a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
		const bCreated =
			b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
		if (Number.isFinite(aCreated) && Number.isFinite(bCreated) && aCreated !== bCreated) {
			return aCreated - bCreated;
		}
		return a.id.localeCompare(b.id);
	});
}

export function sumBroadcastDurations(items: BroadcastPlaylistItem[]): number {
	return items.reduce((total, item) => total + broadcastItemDuration(item), 0);
}

/**
 * Playlist items that were actually aired, i.e. have at least one closed timeline
 * segment. The still-open current segment is not reported here: the UI highlights
 * it separately as “live”; planned but never reached items stay unplayed.
 */
export function getBroadcastPlayedItemIds(
	segments: readonly BroadcastTimelineSegment[]
): Set<string> {
	const ids = new Set<string>();
	for (const segment of segments) {
		if (segment.programEndSeconds !== null) ids.add(segment.itemId);
	}
	return ids;
}

/** Ordered playlist, or a synthetic single item built from legacy chapter fields. */
export function getBroadcastTimelineItems(state: BroadcastState): BroadcastPlaylistItem[] {
	if (state.items.length > 0) return sortBroadcastPlaylist(state.items);
	return [
		{
			id: state.currentItemId ?? '',
			broadcastId: state.id,
			position: 0,
			chapterId: state.chapterId,
			versionId: state.versionId,
			title: state.chapterTitle,
			chapterNumber: 0,
			volumeId: state.volumeId,
			volumeTitle: state.volumeTitle,
			bookId: state.bookId,
			bookTitle: state.bookTitle,
			audioUrl: state.audioUrl,
			durationSeconds: state.durationSeconds,
			createdAt: state.scheduledStartAt
		}
	];
}

export interface BroadcastSequentialSlot {
	item: BroadcastPlaylistItem;
	itemIndex: number;
	programStartSeconds: number;
	programEndSeconds: number;
	audioStartSeconds: number;
	audioEndSeconds: number;
}

/** Official broadcast timeline: playlist items played strictly back-to-back from program second 0. */
export function buildBroadcastSequentialTimeline(
	items: BroadcastPlaylistItem[]
): BroadcastSequentialSlot[] {
	let cursor = 0;
	return sortBroadcastPlaylist(items).map((item, itemIndex) => {
		const duration = broadcastItemDuration(item);
		const programStartSeconds = cursor;
		const programEndSeconds = cursor + duration;
		cursor = programEndSeconds;
		return {
			item,
			itemIndex,
			programStartSeconds,
			programEndSeconds,
			audioStartSeconds: 0,
			audioEndSeconds: duration
		};
	});
}

export interface BroadcastTimelinePoint {
	item: BroadcastPlaylistItem;
	itemIndex: number;
	itemId: string;
	programStartSeconds: number;
	programEndSeconds: number;
	audioPositionSeconds: number;
}

/** Resolve the official sequential item and audio offset at a program second. */
export function resolveOfficialBroadcastPosition(
	items: BroadcastPlaylistItem[],
	programSeconds: number
): BroadcastTimelinePoint | null {
	if (!Number.isFinite(programSeconds)) return null;
	const t = Math.max(0, programSeconds);
	for (const slot of buildBroadcastSequentialTimeline(items)) {
		if (t < slot.programEndSeconds) {
			return {
				item: slot.item,
				itemIndex: slot.itemIndex,
				itemId: slot.item.id,
				programStartSeconds: slot.programStartSeconds,
				programEndSeconds: slot.programEndSeconds,
				audioPositionSeconds: Math.max(0, t - slot.programStartSeconds)
			};
		}
	}
	return null;
}

export interface BroadcastSegmentPosition {
	segment: BroadcastTimelineSegment;
	audioPositionSeconds: number;
}

/** Resolve a host program segment at a program second (paused gaps return null). */
export function resolveBroadcastTimelineSegment(
	segments: BroadcastTimelineSegment[],
	programSeconds: number
): BroadcastSegmentPosition | null {
	if (!Number.isFinite(programSeconds)) return null;
	const t = Math.max(0, programSeconds);
	let best: BroadcastTimelineSegment | null = null;
	for (const segment of segments) {
		if (t < segment.programStartSeconds) continue;
		if (segment.programEndSeconds !== null && t >= segment.programEndSeconds) continue;
		if (!best || segment.programStartSeconds >= best.programStartSeconds) best = segment;
	}
	if (!best) return null;
	const rate = normalizeBroadcastPlaybackRate(best.playbackRate);
	let audio = best.audioStartSeconds + Math.max(0, t - best.programStartSeconds) * rate;
	if (best.audioEndSeconds !== null) audio = Math.min(audio, best.audioEndSeconds);
	return { segment: best, audioPositionSeconds: Math.max(0, audio) };
}

export interface BroadcastHostPlaybackCursor {
	startedAt: Date | string | null;
	currentItemId: string | null;
	playbackPositionSeconds: number | null;
	playbackUpdatedAt: Date | string | null;
	playbackPlaying: boolean;
	playbackRate?: number;
}

export interface BroadcastHostPlaybackTransition {
	fromItemId: string;
	fromItemIndex: number;
	toItemId: string | null;
	toItemIndex: number | null;
	/** Program second (`floor`) at which the boundary occurred. */
	programSeconds: number;
	/** Exact wall-clock boundary time. */
	at: Date;
	audioEndSeconds: number;
	audioStartSeconds: number;
	playbackRate: number;
}

export interface BroadcastHostPlaybackAdvance {
	currentItemId: string | null;
	currentItemIndex: number;
	playbackPositionSeconds: number;
	playbackUpdatedAt: Date;
	playbackPlaying: boolean;
	transitions: BroadcastHostPlaybackTransition[];
	changed: boolean;
	atEnd: boolean;
	programDurationSeconds: number;
	playbackRate: number;
}

/**
 * Advance host playback over playlist boundaries that happened between `playbackUpdatedAt` and `now`.
 * It never ends the broadcast: exhausting the last item simply pauses at its end (`atEnd`).
 * When boundaries are crossed, the returned cursor is based at the last boundary (position 0 there)
 * so that listeners can derive the exact in-item position with `broadcastPlaybackPosition`.
 */
export function advanceHostPlayback(
	items: BroadcastPlaylistItem[],
	playback: BroadcastHostPlaybackCursor,
	now: Date | string | number = new Date()
): BroadcastHostPlaybackAdvance {
	const sorted = sortBroadcastPlaylist(items);
	const nowMs = typeof now === 'number' ? now : new Date(now).getTime();
	const playbackRate = normalizeBroadcastPlaybackRate(playback.playbackRate);
	const startedMs = playback.startedAt
		? playback.startedAt instanceof Date
			? playback.startedAt.getTime()
			: new Date(playback.startedAt).getTime()
		: NaN;
	const updatedMs = playback.playbackUpdatedAt
		? playback.playbackUpdatedAt instanceof Date
			? playback.playbackUpdatedAt.getTime()
			: new Date(playback.playbackUpdatedAt).getTime()
		: NaN;
	const programDurationSeconds = sumBroadcastDurations(sorted);
	const rawPosition = Number(playback.playbackPositionSeconds);
	const initialPosition = Math.max(0, Number.isFinite(rawPosition) ? rawPosition : 0);
	if (sorted.length === 0) {
		return {
			currentItemId: playback.currentItemId,
			currentItemIndex: -1,
			playbackPositionSeconds: initialPosition,
			playbackUpdatedAt: new Date(Number.isFinite(updatedMs) ? updatedMs : nowMs),
			playbackPlaying: false,
			transitions: [],
			changed: false,
			atEnd: false,
			programDurationSeconds: 0,
			playbackRate
		};
	}
	let currentIndex = sorted.findIndex((item) => item.id === playback.currentItemId);
	if (currentIndex < 0) currentIndex = 0;
	let current = sorted[currentIndex];
	let duration = broadcastItemDuration(current);
	let position = Math.min(duration, initialPosition);
	const updatedAt = new Date(Number.isFinite(updatedMs) ? updatedMs : nowMs);
	const unchanged: BroadcastHostPlaybackAdvance = {
		currentItemId: current.id,
		currentItemIndex: currentIndex,
		playbackPositionSeconds: position,
		playbackUpdatedAt: updatedAt,
		playbackPlaying: playback.playbackPlaying,
		transitions: [],
		changed: false,
		atEnd: false,
		programDurationSeconds,
		playbackRate
	};
	if (!playback.playbackPlaying || !Number.isFinite(startedMs) || !Number.isFinite(updatedMs)) {
		return unchanged;
	}
	let remainingMs = nowMs - updatedMs;
	if (remainingMs <= 0) return unchanged;
	let cursorMs = updatedMs;
	let lastBoundaryMs: number | null = null;
	const transitions: BroadcastHostPlaybackTransition[] = [];
	while (true) {
		const remainingWallMs = Math.max(0, ((duration - position) / playbackRate) * 1000);
		if (remainingMs < remainingWallMs) {
			break;
		}
		const boundaryMs = cursorMs + remainingWallMs;
		remainingMs -= remainingWallMs;
		cursorMs = boundaryMs;
		lastBoundaryMs = boundaryMs;
		const nextIndex = currentIndex + 1;
		const nextItem = sorted[nextIndex] ?? null;
		transitions.push({
			fromItemId: current.id,
			fromItemIndex: currentIndex,
			toItemId: nextItem?.id ?? null,
			toItemIndex: nextItem ? nextIndex : null,
			programSeconds: Math.max(0, Math.floor((boundaryMs - startedMs) / 1000)),
			at: new Date(boundaryMs),
			audioEndSeconds: duration,
			audioStartSeconds: 0,
			playbackRate
		});
		if (!nextItem) {
			return {
				currentItemId: current.id,
				currentItemIndex: currentIndex,
				playbackPositionSeconds: Math.ceil(duration),
				playbackUpdatedAt: new Date(boundaryMs),
				playbackPlaying: false,
				transitions,
				changed: true,
				atEnd: true,
				programDurationSeconds,
				playbackRate
			};
		}
		currentIndex = nextIndex;
		current = nextItem;
		duration = broadcastItemDuration(current);
		position = 0;
		// Skip zero-duration items at the boundary, but stop at the next real item if we are exactly at `now`.
		if (duration > 0 && remainingMs === 0) break;
	}
	if (transitions.length === 0) return unchanged;
	return {
		currentItemId: current.id,
		currentItemIndex: currentIndex,
		playbackPositionSeconds: 0,
		playbackUpdatedAt: new Date(lastBoundaryMs ?? cursorMs),
		playbackPlaying: true,
		transitions,
		changed: true,
		atEnd: false,
		programDurationSeconds,
		playbackRate
	};
}

export interface LiveBroadcastResumeTrack {
	broadcastLive?: unknown;
	broadcastHost?: unknown;
	broadcastStartedAt?: unknown;
	broadcastPlaybackPosition?: unknown;
	broadcastPlaybackUpdatedAt?: unknown;
	broadcastPlaybackPlaying?: unknown;
	broadcastPlaybackRate?: unknown;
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
		const rate = normalizeBroadcastPlaybackRate(track.broadcastPlaybackRate);
		const elapsed = track.broadcastPlaybackPlaying
			? Math.max(0, (nowMs - clockSkewMs - playbackUpdatedAt) / 1000) * rate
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
