import { audioVersionKey } from '$lib/entities/audio';
import { normalizeBroadcastPlaybackRate } from '$lib/entities/broadcast/domain';
import type {
	BroadcastChatMessage,
	BroadcastPinnedMessage,
	BroadcastPlaylistItem,
	BroadcastState,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';
import { buildBroadcastReplayTimeline } from '$lib/entities/broadcast/replay';

export type BroadcastReplaySnapshotDate = string;

/** Broadcast metadata/state without playlist arrays, serialized for offline snapshots. */
export interface BroadcastReplaySnapshotBroadcast extends Omit<
	BroadcastState,
	| 'items'
	| 'segments'
	| 'scheduledStartAt'
	| 'startedAt'
	| 'endedAt'
	| 'publishedAt'
	| 'playbackUpdatedAt'
> {
	scheduledStartAt: BroadcastReplaySnapshotDate;
	startedAt: BroadcastReplaySnapshotDate | null;
	endedAt: BroadcastReplaySnapshotDate | null;
	publishedAt: BroadcastReplaySnapshotDate | null;
	playbackUpdatedAt: BroadcastReplaySnapshotDate | null;
}

/** One chapter/version audio file required to play a replay timeline offline. */
export interface BroadcastReplayAudioFile {
	key: string;
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
}

/** Complete offline snapshot of a published multi-chapter replay. */
export interface BroadcastReplaySnapshot {
	broadcastId: string;
	broadcast: BroadcastReplaySnapshotBroadcast;
	items: BroadcastPlaylistItem[];
	segments: BroadcastTimelineSegment[];
	messages: BroadcastChatMessage<string>[];
	pinnedMessage: BroadcastPinnedMessage | null;
	revision: string;
	savedAt: number;
	url: string;
	audioFiles: BroadcastReplayAudioFile[];
	chatTruncated?: boolean;
}

export interface CreateBroadcastReplaySnapshotInput {
	broadcast: BroadcastState;
	messages: readonly BroadcastChatMessage<Date | string>[];
	pinnedMessage?: BroadcastPinnedMessage | null;
	savedAt?: number;
	url?: string;
	chatTruncated?: boolean;
}

export const BROADCAST_REPLAY_DOWNLOAD_PREFIX = 'broadcast-replay:';

/** Synthetic downloads-table primary key for a replay: it can never collide with a chapter audio key. */
export function broadcastReplayDownloadKey(broadcastId: string): string {
	return BROADCAST_REPLAY_DOWNLOAD_PREFIX + broadcastId;
}

export function isBroadcastReplayDownloadKey(key: string): boolean {
	return key.startsWith(BROADCAST_REPLAY_DOWNLOAD_PREFIX);
}

function toIsoString(value: Date | string): string {
	const date = value instanceof Date ? value : new Date(value);
	return Number.isFinite(date.getTime()) ? date.toISOString() : String(value);
}

function toOptionalIsoString(value: Date | string | null | undefined): string | null {
	if (value === null || value === undefined) return null;
	return toIsoString(value);
}

function normalizeItem(item: BroadcastPlaylistItem): BroadcastPlaylistItem {
	return { ...item, createdAt: toIsoString(item.createdAt) };
}

function normalizeSegment(segment: BroadcastTimelineSegment): BroadcastTimelineSegment {
	return { ...segment, createdAt: toIsoString(segment.createdAt) };
}

function normalizeMessage(
	message: BroadcastChatMessage<Date | string>
): BroadcastChatMessage<string> {
	return {
		...message,
		createdAt: toIsoString(message.createdAt),
		reactions: { ...(message.reactions ?? {}) },
		taggedIllustrationIds: message.taggedIllustrationIds
			? [...message.taggedIllustrationIds]
			: undefined,
		taggedMomentKeys: message.taggedMomentKeys ? [...message.taggedMomentKeys] : undefined,
		editedAt: message.editedAt ? toIsoString(message.editedAt) : undefined
	};
}

function normalizeSnapshotBroadcast(
	state: BroadcastState | BroadcastReplaySnapshotBroadcast
): BroadcastReplaySnapshotBroadcast {
	return {
		id: state.id,
		currentItemId: state.currentItemId,
		programDurationSeconds: state.programDurationSeconds,
		chapterId: state.chapterId,
		title: state.title,
		description: state.description,
		coverUrl: state.coverUrl,
		coverBlurhash: state.coverBlurhash,
		volumeBlurhash: state.volumeBlurhash,
		scheduledStartAt: toIsoString(state.scheduledStartAt),
		startedAt: toOptionalIsoString(state.startedAt),
		endedAt: toOptionalIsoString(state.endedAt),
		saveRecording: state.saveRecording,
		publishAfterEnd: state.publishAfterEnd,
		chatEnabled: state.chatEnabled,
		autoStart: state.autoStart,
		chatSlowModeSeconds: state.chatSlowModeSeconds,
		pinnedMessageId: state.pinnedMessageId,
		publishedAt: toOptionalIsoString(state.publishedAt),
		hostUserId: state.hostUserId,
		hostName: state.hostName,
		playbackPositionSeconds: state.playbackPositionSeconds,
		playbackUpdatedAt: toOptionalIsoString(state.playbackUpdatedAt),
		playbackPlaying: state.playbackPlaying,
		playbackRate: state.playbackRate,
		activeIllustrationId: state.activeIllustrationId,
		versionId: state.versionId,
		versionTitle: state.versionTitle,
		chapterTitle: state.chapterTitle,
		volumeTitle: state.volumeTitle,
		bookTitle: state.bookTitle,
		audioUrl: state.audioUrl,
		durationSeconds: state.durationSeconds,
		volumeId: state.volumeId,
		bookId: state.bookId
	};
}

function hashString(value: string): string {
	let h1 = 0xdeadbeef;
	let h2 = 0x41c6ce57;
	for (let index = 0; index < value.length; index += 1) {
		const code = value.charCodeAt(index);
		h1 = Math.imul(h1 ^ code, 2654435761);
		h2 = Math.imul(h2 ^ code, 1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
	return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

function isSnapshotSource(
	source: BroadcastState | BroadcastReplaySnapshot
): source is BroadcastReplaySnapshot {
	return 'broadcast' in source;
}

/**
 * Content revision of everything that affects replay playback: broadcast metadata,
 * playlist items and program-time segments. Volatile host/chat fields are excluded
 * so a live poll cannot invalidate a published snapshot without a real change.
 * Dates are canonicalized to ISO strings, which makes SSR Dates and JSON strings equal.
 */
export function computeBroadcastReplayRevision(
	source: BroadcastState | BroadcastReplaySnapshot
): string {
	const snapshot = isSnapshotSource(source) ? source : null;
	const broadcast = snapshot ? snapshot.broadcast : (source as BroadcastState);
	const items = snapshot ? snapshot.items : (source as BroadcastState).items;
	const segments = snapshot ? snapshot.segments : (source as BroadcastState).segments;
	const canonical = {
		version: 1,
		broadcast: {
			id: broadcast.id,
			title: broadcast.title,
			description: broadcast.description ?? null,
			coverUrl: broadcast.coverUrl ?? null,
			coverBlurhash: broadcast.coverBlurhash ?? null,
			volumeBlurhash: broadcast.volumeBlurhash ?? null,
			chapterId: broadcast.chapterId,
			scheduledStartAt: toIsoString(broadcast.scheduledStartAt),
			startedAt: toOptionalIsoString(broadcast.startedAt),
			endedAt: toOptionalIsoString(broadcast.endedAt),
			publishedAt: toOptionalIsoString(broadcast.publishedAt),
			saveRecording: Boolean(broadcast.saveRecording),
			publishAfterEnd: Boolean(broadcast.publishAfterEnd),
			chatEnabled: Boolean(broadcast.chatEnabled),
			autoStart: broadcast.autoStart !== false,
			hostUserId: broadcast.hostUserId ?? null,
			hostName: broadcast.hostName ?? null,
			versionId: broadcast.versionId,
			versionTitle: broadcast.versionTitle ?? null,
			chapterTitle: broadcast.chapterTitle,
			volumeTitle: broadcast.volumeTitle,
			bookTitle: broadcast.bookTitle,
			audioUrl: broadcast.audioUrl,
			durationSeconds: Number(broadcast.durationSeconds) || 0,
			programDurationSeconds: Number(broadcast.programDurationSeconds) || 0,
			currentItemId: broadcast.currentItemId ?? null,
			volumeId: broadcast.volumeId,
			bookId: broadcast.bookId,
			playbackRate: normalizeBroadcastPlaybackRate(broadcast.playbackRate)
		},
		items: [...items]
			.sort((a, b) =>
				a.position !== b.position ? a.position - b.position : a.id.localeCompare(b.id)
			)
			.map((item) => ({
				id: item.id,
				position: item.position,
				chapterId: item.chapterId,
				versionId: item.versionId || 'default',
				title: item.title,
				chapterNumber: item.chapterNumber,
				volumeId: item.volumeId,
				volumeTitle: item.volumeTitle,
				bookId: item.bookId,
				bookTitle: item.bookTitle,
				audioUrl: item.audioUrl,
				durationSeconds: Number(item.durationSeconds) || 0
			})),
		segments: [...segments]
			.sort((a, b) =>
				a.programStartSeconds !== b.programStartSeconds
					? a.programStartSeconds - b.programStartSeconds
					: a.id.localeCompare(b.id)
			)
			.map((segment) => ({
				id: segment.id,
				itemId: segment.itemId,
				programStartSeconds: segment.programStartSeconds,
				programEndSeconds: segment.programEndSeconds,
				audioStartSeconds: segment.audioStartSeconds,
				audioEndSeconds: segment.audioEndSeconds,
				playbackRate: normalizeBroadcastPlaybackRate(segment.playbackRate)
			}))
	};
	return 'replay-v1-' + hashString(JSON.stringify(canonical));
}

/**
 * Unique OPFS audio files needed by the replay timeline, in program order.
 * Only segments of the actual replay are included: planned chapters that never
 * aired on a host broadcast are not downloaded. Legacy single-item and sequential
 * fallback timelines are handled by buildBroadcastReplayTimeline.
 */
export function collectBroadcastReplayAudioFiles(
	state: BroadcastState
): BroadcastReplayAudioFile[] {
	const timeline = buildBroadcastReplayTimeline(state);
	const files = new Map<string, BroadcastReplayAudioFile>();
	for (const segment of timeline.segments) {
		const item = segment.item;
		const versionId = item.versionId || 'default';
		const key = audioVersionKey(item.chapterId, versionId);
		if (files.has(key)) continue;
		files.set(key, {
			key,
			chapterId: item.chapterId,
			versionId,
			title: item.title,
			audioUrl: item.audioUrl,
			durationSeconds: item.durationSeconds
		});
	}
	return [...files.values()];
}

export function createBroadcastReplaySnapshot(
	input: CreateBroadcastReplaySnapshotInput
): BroadcastReplaySnapshot {
	const { broadcast } = input;
	const snapshotBroadcast = normalizeSnapshotBroadcast(broadcast);
	return {
		broadcastId: broadcast.id,
		broadcast: snapshotBroadcast,
		items: broadcast.items.map(normalizeItem),
		segments: broadcast.segments.map(normalizeSegment),
		messages: input.messages.map(normalizeMessage),
		pinnedMessage: input.pinnedMessage ? { ...input.pinnedMessage } : null,
		revision: computeBroadcastReplayRevision(broadcast),
		savedAt: input.savedAt ?? Date.now(),
		url: input.url ?? '/broadcasts/' + broadcast.id,
		audioFiles: collectBroadcastReplayAudioFiles(broadcast),
		...(input.chatTruncated ? { chatTruncated: true } : {})
	};
}

/** Rebuilds a full BroadcastState (with Date objects) for the existing replay page controller. */
export function restoreBroadcastReplayState(snapshot: BroadcastReplaySnapshot): BroadcastState {
	const broadcast = snapshot.broadcast;
	return {
		...broadcast,
		scheduledStartAt: new Date(broadcast.scheduledStartAt),
		startedAt: broadcast.startedAt ? new Date(broadcast.startedAt) : null,
		endedAt: broadcast.endedAt ? new Date(broadcast.endedAt) : null,
		publishedAt: broadcast.publishedAt ? new Date(broadcast.publishedAt) : null,
		playbackUpdatedAt: broadcast.playbackUpdatedAt ? new Date(broadcast.playbackUpdatedAt) : null,
		items: snapshot.items.map((item) => ({ ...item })),
		segments: snapshot.segments.map((segment) => ({ ...segment }))
	};
}

export function restoreBroadcastReplayMessages(
	snapshot: BroadcastReplaySnapshot
): BroadcastChatMessage<string>[] {
	return snapshot.messages.map((message) => ({
		...message,
		reactions: { ...(message.reactions ?? {}) },
		taggedIllustrationIds: [...(message.taggedIllustrationIds ?? [])],
		taggedMomentKeys: [...(message.taggedMomentKeys ?? [])],
		editedAt: message.editedAt ?? null
	}));
}

/** Confirmed server state differs from the downloaded snapshot: flag it, never auto-delete it. */
export function isBroadcastReplaySnapshotOutdated(
	snapshot: Pick<BroadcastReplaySnapshot, 'revision'>,
	currentState: BroadcastState
): boolean {
	return snapshot.revision !== computeBroadcastReplayRevision(currentState);
}
