export const MAX_CHAT_LENGTH = 500;
export const CHAT_RATE_LIMIT = 5;
export const CHAT_RATE_WINDOW_MS = 10_000;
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
