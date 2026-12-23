import type { SyncItem } from '$lib/features/offline-db';
import { audioVersionKey, normalizeVersionId } from '$lib/entities/audio';
import {
	mergePreferencesPatches,
	normalizePreferencesPatch,
	type UserPreferencesPatch
} from '$lib/shared/settings';
import type { ListenHeartbeatPayload } from '$lib/features/client/analytics';
import { normalizeListenSegments } from '$lib/entities/analytics';

export const MAX_SYNC_BATCH = 100;
export const MAX_LISTEN_CHUNK_SECONDS = 300;

export interface QueuedProgressUpdate {
	chapterId: string;
	versionId: string;
	progressSeconds: number;
	isCompleted: boolean;
	updatedAt: number;
}

export interface QueuedHistoryUpdate {
	id: string;
	chapterId: string;
	versionId: string;
	startedAt: number;
	endedAt: number;
	startPositionSeconds: number;
	endPositionSeconds: number;
	listenedSeconds: number;
	isCompleted: boolean;
}

export interface QueuedBookmarkUpsertPayload {
	id: string;
	chapterId: string;
	broadcastId?: string | null;
	broadcastItemId?: string | null;
	versionId?: string;
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	note?: string;
	/** True when created locally while not yet synced to server; DELETE cancels ADD. */
	createdOffline?: boolean;
}

export interface QueuedBroadcastProgress {
	broadcastId: string;
	kind: 'live' | 'replay';
	positionSeconds: number;
	isCompleted: boolean;
	title?: string;
	updatedAt: number;
}

export type ServerBookmarkUpdate =
	| {
			id: string;
			chapterId: string;
			broadcastId: string | null;
			broadcastItemId: string | null;
			versionId: string;
			timestampSeconds: number;
			endTimestampSeconds: number | null;
			note: string;
			action: 'upsert';
	  }
	| { id: string; action: 'delete' };

export interface ServerVolumeLikeUpdate {
	id: string;
	volumeId: string;
	action: 'like' | 'unlike';
	timestamp: number;
}

export interface ServerChapterLikeUpdate {
	id: string;
	chapterId: string;
	versionId: string;
	action: 'like' | 'unlike';
	timestamp: number;
}

export interface SnapshotRef {
	id: number;
	action: SyncItem['action'];
	timestamp: number;
}

export interface CompactedUserSyncBatch {
	progressUpdates: QueuedProgressUpdate[];
	historyUpdates: QueuedHistoryUpdate[];
	bookmarkUpdates: ServerBookmarkUpdate[];
	volumeLikeUpdates: ServerVolumeLikeUpdate[];
	chapterLikeUpdates: ServerChapterLikeUpdate[];
	preferencesUpdate?: UserPreferencesPatch;
	refs: SnapshotRef[];
}

export interface CompactedUserQueue {
	progress: Array<{ key: string; update: QueuedProgressUpdate; refs: SnapshotRef[] }>;
	history: Array<{ key: string; update: QueuedHistoryUpdate; refs: SnapshotRef[] }>;
	bookmarks: Array<{ key: string; update: ServerBookmarkUpdate; refs: SnapshotRef[] }>;
	volumeLikes: Array<{ key: string; update: ServerVolumeLikeUpdate; refs: SnapshotRef[] }>;
	chapterLikes: Array<{ key: string; update: ServerChapterLikeUpdate; refs: SnapshotRef[] }>;
	preferences: { update: UserPreferencesPatch; refs: SnapshotRef[] } | null;
	/** IDs of malformed or cancelled rows that can be deleted immediately. */
	dropRefs: SnapshotRef[];
}

export function nextMonotonicTimestamp(now: number, prevTimestamp?: number): number {
	const base = Number.isFinite(now) ? now : Date.now();
	if (typeof prevTimestamp === 'number' && Number.isFinite(prevTimestamp)) {
		return Math.max(base, prevTimestamp + 1);
	}
	return base;
}

export function normalizeProgressUpdate(
	raw: unknown,
	fallbackTimestamp: number
): QueuedProgressUpdate | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const row = raw as Record<string, unknown>;
	const chapterId = typeof row.chapterId === 'string' ? row.chapterId.trim() : '';
	const rawSeconds = typeof row.progressSeconds === 'number' ? row.progressSeconds : NaN;
	if (!chapterId || !Number.isFinite(rawSeconds) || rawSeconds < 0) return null;
	const rawUpdatedAt = typeof row.updatedAt === 'number' ? row.updatedAt : fallbackTimestamp;
	const updatedAt =
		Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0 ? rawUpdatedAt : fallbackTimestamp;
	return {
		chapterId,
		versionId: normalizeVersionId(row.versionId),
		progressSeconds: Math.min(86_400, Math.floor(rawSeconds)),
		isCompleted: row.isCompleted === true,
		updatedAt
	};
}

/** Handles both compacted single-object payloads and legacy array payloads. */
export function extractProgressUpdates(item: SyncItem): QueuedProgressUpdate[] {
	const rawList = Array.isArray(item.payload) ? item.payload : [item.payload];
	const out: QueuedProgressUpdate[] = [];
	for (const raw of rawList) {
		const parsed = normalizeProgressUpdate(raw, item.timestamp);
		if (parsed) out.push(parsed);
	}
	return out;
}

export function mergeProgressUpdates(
	prev: QueuedProgressUpdate,
	next: QueuedProgressUpdate
): QueuedProgressUpdate {
	const preferNext = next.updatedAt >= prev.updatedAt;
	return {
		chapterId: next.chapterId,
		versionId: normalizeVersionId(next.versionId),
		progressSeconds: preferNext ? next.progressSeconds : prev.progressSeconds,
		isCompleted: Boolean(prev.isCompleted || next.isCompleted),
		updatedAt: Math.max(prev.updatedAt, next.updatedAt)
	};
}

export function normalizeHistoryUpdate(raw: unknown): QueuedHistoryUpdate | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const row = raw as Record<string, unknown>;
	const id = typeof row.id === 'string' ? row.id.trim() : '';
	const chapterId = typeof row.chapterId === 'string' ? row.chapterId.trim() : '';
	const startedAt = typeof row.startedAt === 'number' ? row.startedAt : NaN;
	const endedAt = typeof row.endedAt === 'number' ? row.endedAt : NaN;
	if (!id || !chapterId || !Number.isFinite(startedAt) || !Number.isFinite(endedAt)) return null;
	if (startedAt <= 0 || endedAt < startedAt) return null;
	const startPos =
		typeof row.startPositionSeconds === 'number' && Number.isFinite(row.startPositionSeconds)
			? Math.max(0, Math.floor(row.startPositionSeconds))
			: 0;
	const endPos =
		typeof row.endPositionSeconds === 'number' && Number.isFinite(row.endPositionSeconds)
			? Math.max(0, Math.floor(row.endPositionSeconds))
			: 0;
	const listened =
		typeof row.listenedSeconds === 'number' && Number.isFinite(row.listenedSeconds)
			? Math.min(86_400, Math.max(0, Math.floor(row.listenedSeconds)))
			: 0;
	return {
		id,
		chapterId,
		versionId: normalizeVersionId(row.versionId),
		startedAt,
		endedAt,
		startPositionSeconds: startPos,
		endPositionSeconds: endPos,
		listenedSeconds: listened,
		isCompleted: row.isCompleted === true
	};
}

export function mergeHistoryUpdates(
	prev: QueuedHistoryUpdate,
	next: QueuedHistoryUpdate
): QueuedHistoryUpdate {
	return {
		id: next.id,
		chapterId: next.chapterId,
		versionId: normalizeVersionId(next.versionId),
		startedAt: Math.min(prev.startedAt, next.startedAt),
		endedAt: Math.max(prev.endedAt, next.endedAt),
		startPositionSeconds:
			prev.startedAt <= next.startedAt ? prev.startPositionSeconds : next.startPositionSeconds,
		endPositionSeconds:
			next.endedAt >= prev.endedAt ? next.endPositionSeconds : prev.endPositionSeconds,
		listenedSeconds: Math.max(prev.listenedSeconds, next.listenedSeconds),
		isCompleted: Boolean(prev.isCompleted || next.isCompleted)
	};
}

export function normalizeBroadcastProgress(
	raw: unknown,
	fallbackTimestamp: number
): QueuedBroadcastProgress | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const row = raw as Record<string, unknown>;
	const broadcastId = typeof row.broadcastId === 'string' ? row.broadcastId.trim() : '';
	const positionSeconds = typeof row.positionSeconds === 'number' ? row.positionSeconds : NaN;
	const kind = row.kind === 'live' ? 'live' : row.kind === 'replay' ? 'replay' : null;
	if (!broadcastId || !kind || !Number.isFinite(positionSeconds) || positionSeconds < 0) {
		return null;
	}
	const rawUpdatedAt = typeof row.updatedAt === 'number' ? row.updatedAt : fallbackTimestamp;
	const updatedAt =
		Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0 ? rawUpdatedAt : fallbackTimestamp;
	return {
		broadcastId,
		kind,
		positionSeconds: Math.floor(positionSeconds),
		isCompleted: row.isCompleted === true,
		...(typeof row.title === 'string' && row.title.trim() ? { title: row.title.trim() } : {}),
		updatedAt
	};
}

export function mergeBroadcastProgress(
	prev: QueuedBroadcastProgress,
	next: QueuedBroadcastProgress
): QueuedBroadcastProgress {
	const preferNext = next.updatedAt >= prev.updatedAt;
	return {
		broadcastId: next.broadcastId,
		kind: preferNext ? next.kind : prev.kind,
		positionSeconds: preferNext ? next.positionSeconds : prev.positionSeconds,
		isCompleted: Boolean(prev.isCompleted || next.isCompleted),
		title: next.title ?? prev.title,
		updatedAt: Math.max(prev.updatedAt, next.updatedAt)
	};
}

export function toServerBookmarkUpdate(item: SyncItem): ServerBookmarkUpdate | null {
	const payload = item.payload as QueuedBookmarkUpsertPayload | undefined;
	if (!payload?.id) return null;

	if (item.action === 'ADD_BOOKMARK') {
		if (!payload.chapterId || typeof payload.timestampSeconds !== 'number') return null;
		const start = Math.max(0, Math.floor(payload.timestampSeconds));
		const end =
			payload.endTimestampSeconds != null &&
			Number.isFinite(payload.endTimestampSeconds) &&
			Math.floor(payload.endTimestampSeconds) > start
				? Math.floor(payload.endTimestampSeconds)
				: null;
		return {
			id: payload.id,
			chapterId: payload.chapterId,
			broadcastId: payload.broadcastId ?? null,
			broadcastItemId:
				typeof payload.broadcastItemId === 'string' && payload.broadcastItemId.trim()
					? payload.broadcastItemId
					: null,
			versionId: normalizeVersionId(payload.versionId),
			timestampSeconds: start,
			endTimestampSeconds: end,
			note: payload.note ?? '',
			action: 'upsert'
		};
	}

	if (item.action === 'REMOVE_BOOKMARK') {
		return { id: payload.id, action: 'delete' };
	}

	return null;
}

export function isBookmarkCreatedOffline(item: SyncItem): boolean {
	if (item.action !== 'ADD_BOOKMARK') return false;
	const payload = item.payload as { createdOffline?: unknown } | null | undefined;
	return payload?.createdOffline === true;
}

export function listenSessionMergeKey(session: ListenHeartbeatPayload): string {
	return [
		session.chapterId,
		normalizeVersionId(session.versionId),
		session.startedAt,
		session.dateKey ?? ''
	].join('::');
}

export function normalizeListenSession(raw: unknown): ListenHeartbeatPayload | null {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
	const row = raw as Record<string, unknown>;
	const chapterId = typeof row.chapterId === 'string' ? row.chapterId.trim() : '';
	const startedAt = typeof row.startedAt === 'string' ? row.startedAt.trim() : '';
	const listenedSeconds =
		typeof row.listenedSeconds === 'number' && Number.isFinite(row.listenedSeconds)
			? Math.floor(row.listenedSeconds)
			: 0;
	if (!chapterId || !startedAt || listenedSeconds <= 0) return null;
	const segments = normalizeListenSegments(row.segments);
	return {
		chapterId,
		versionId: normalizeVersionId(row.versionId),
		...(typeof row.bookId === 'string' && row.bookId ? { bookId: row.bookId } : {}),
		...(typeof row.volumeId === 'string' && row.volumeId ? { volumeId: row.volumeId } : {}),
		listenedSeconds: Math.min(MAX_LISTEN_CHUNK_SECONDS, listenedSeconds),
		startedAt,
		...(typeof row.dateKey === 'string' && row.dateKey ? { dateKey: row.dateKey } : {}),
		...(segments.length > 0 ? { segments } : {})
	};
}

/**
 * Compacts raw user syncQueue items (chronologically ordered) into deduplicated
 * per-entity mutations ready for POST /api/user/sync.
 * Also handles legacy multi-item UPDATE_PROGRESS arrays and ADD+REMOVE bookmark cancellation.
 */
export function compactUserQueueItems(items: ReadonlyArray<SyncItem>): CompactedUserQueue {
	const sorted = [...items].sort(
		(a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0) || (a.id ?? 0) - (b.id ?? 0)
	);

	const progressMap = new Map<string, { update: QueuedProgressUpdate; refs: SnapshotRef[] }>();
	const historyMap = new Map<string, { update: QueuedHistoryUpdate; refs: SnapshotRef[] }>();
	const bookmarkMap = new Map<
		string,
		{ update: ServerBookmarkUpdate; createdOffline: boolean; refs: SnapshotRef[] }
	>();
	const volumeLikeMap = new Map<string, { update: ServerVolumeLikeUpdate; refs: SnapshotRef[] }>();
	const chapterLikeMap = new Map<
		string,
		{ update: ServerChapterLikeUpdate; refs: SnapshotRef[] }
	>();
	const prefPatches: UserPreferencesPatch[] = [];
	const prefRefs: SnapshotRef[] = [];
	const dropRefs: SnapshotRef[] = [];

	const makeRef = (item: SyncItem): SnapshotRef | null =>
		item.id !== undefined ? { id: item.id, action: item.action, timestamp: item.timestamp } : null;

	for (const item of sorted) {
		const ref = makeRef(item);

		switch (item.action) {
			case 'UPDATE_PROGRESS': {
				const parsedList = extractProgressUpdates(item);
				if (parsedList.length === 0) {
					if (ref) dropRefs.push(ref);
					break;
				}
				for (const parsed of parsedList) {
					const key = audioVersionKey(parsed.chapterId, parsed.versionId);
					const existing = progressMap.get(key);
					if (existing) {
						existing.update = mergeProgressUpdates(existing.update, parsed);
						if (ref && !existing.refs.some((r) => r.id === ref.id)) existing.refs.push(ref);
					} else {
						progressMap.set(key, { update: parsed, refs: ref ? [ref] : [] });
					}
				}
				break;
			}
			case 'UPSERT_HISTORY': {
				const parsed = normalizeHistoryUpdate(item.payload);
				if (!parsed) {
					if (ref) dropRefs.push(ref);
					break;
				}
				const existing = historyMap.get(parsed.id);
				if (existing) {
					existing.update = mergeHistoryUpdates(existing.update, parsed);
					if (ref) existing.refs.push(ref);
				} else {
					historyMap.set(parsed.id, { update: parsed, refs: ref ? [ref] : [] });
				}
				break;
			}
			case 'ADD_BOOKMARK':
			case 'REMOVE_BOOKMARK': {
				const parsed = toServerBookmarkUpdate(item);
				if (!parsed) {
					if (ref) dropRefs.push(ref);
					break;
				}
				const existing = bookmarkMap.get(parsed.id);
				if (parsed.action === 'delete') {
					if (existing && existing.update.action === 'upsert' && existing.createdOffline) {
						// Created and deleted offline before ever syncing: cancel completely.
						dropRefs.push(...existing.refs);
						if (ref) dropRefs.push(ref);
						bookmarkMap.delete(parsed.id);
					} else if (existing) {
						existing.update = parsed;
						existing.createdOffline = false;
						if (ref) existing.refs.push(ref);
					} else {
						bookmarkMap.set(parsed.id, {
							update: parsed,
							createdOffline: false,
							refs: ref ? [ref] : []
						});
					}
				} else {
					const createdOffline = isBookmarkCreatedOffline(item);
					if (existing) {
						existing.update = parsed;
						existing.createdOffline = Boolean(
							(existing.update.action === 'upsert' && existing.createdOffline) || createdOffline
						);
						if (ref) existing.refs.push(ref);
					} else {
						bookmarkMap.set(parsed.id, {
							update: parsed,
							createdOffline,
							refs: ref ? [ref] : []
						});
					}
				}
				break;
			}
			case 'LIKE_VOLUME':
			case 'UNLIKE_VOLUME': {
				const payload = (item.payload || (item as unknown as { data?: unknown }).data || {}) as {
					id?: string;
					volumeId?: string;
				};
				const volumeId = payload.volumeId || payload.id;
				if (!volumeId) {
					if (ref) dropRefs.push(ref);
					break;
				}
				const update: ServerVolumeLikeUpdate = {
					id: volumeId,
					volumeId,
					action: item.action === 'LIKE_VOLUME' ? 'like' : 'unlike',
					timestamp: item.timestamp
				};
				const existing = volumeLikeMap.get(volumeId);
				if (existing) {
					existing.update = update;
					if (ref) existing.refs.push(ref);
				} else {
					volumeLikeMap.set(volumeId, { update, refs: ref ? [ref] : [] });
				}
				break;
			}
			case 'LIKE_CHAPTER':
			case 'UNLIKE_CHAPTER': {
				const payload = (item.payload || (item as unknown as { data?: unknown }).data || {}) as {
					id?: string;
					chapterId?: string;
					versionId?: string;
				};
				const chapterId = payload.chapterId || payload.id;
				if (!chapterId) {
					if (ref) dropRefs.push(ref);
					break;
				}
				const versionId = normalizeVersionId(payload.versionId);
				const key = audioVersionKey(chapterId, versionId);
				const update: ServerChapterLikeUpdate = {
					id: key,
					chapterId,
					versionId,
					action: item.action === 'LIKE_CHAPTER' ? 'like' : 'unlike',
					timestamp: item.timestamp
				};
				const existing = chapterLikeMap.get(key);
				if (existing) {
					existing.update = update;
					if (ref) existing.refs.push(ref);
				} else {
					chapterLikeMap.set(key, { update, refs: ref ? [ref] : [] });
				}
				break;
			}
			case 'UPDATE_PREFERENCES': {
				const patch = normalizePreferencesPatch(item.payload, item.timestamp);
				if (!patch) {
					if (ref) dropRefs.push(ref);
					break;
				}
				prefPatches.push(patch);
				if (ref) prefRefs.push(ref);
				break;
			}
		}
	}

	const mergedPrefs = prefPatches.length > 0 ? mergePreferencesPatches(prefPatches) : null;

	return {
		progress: [...progressMap.entries()].map(([key, v]) => ({ key, ...v })),
		history: [...historyMap.entries()].map(([key, v]) => ({ key, ...v })),
		bookmarks: [...bookmarkMap.entries()].map(([key, v]) => ({
			key,
			update: v.update,
			refs: v.refs
		})),
		volumeLikes: [...volumeLikeMap.entries()].map(([key, v]) => ({ key, ...v })),
		chapterLikes: [...chapterLikeMap.entries()].map(([key, v]) => ({ key, ...v })),
		preferences: mergedPrefs ? { update: mergedPrefs, refs: prefRefs } : null,
		dropRefs
	};
}

/**
 * Packs a CompactedUserQueue into the minimum number of POST /api/user/sync
 * batches (each array <= MAX_SYNC_BATCH). Normally produces exactly 1 batch!
 */
export function buildCombinedSyncBatches(
	compacted: CompactedUserQueue,
	maxBatch = MAX_SYNC_BATCH
): CompactedUserSyncBatch[] {
	const totalBatches = Math.max(
		compacted.preferences ? 1 : 0,
		Math.ceil(compacted.progress.length / maxBatch),
		Math.ceil(compacted.history.length / maxBatch),
		Math.ceil(compacted.bookmarks.length / maxBatch),
		Math.ceil(compacted.volumeLikes.length / maxBatch),
		Math.ceil(compacted.chapterLikes.length / maxBatch)
	);

	const batches: CompactedUserSyncBatch[] = [];
	for (let i = 0; i < totalBatches; i++) {
		const start = i * maxBatch;
		const end = start + maxBatch;
		const progressSlice = compacted.progress.slice(start, end);
		const historySlice = compacted.history.slice(start, end);
		const bookmarkSlice = compacted.bookmarks.slice(start, end);
		const volumeLikeSlice = compacted.volumeLikes.slice(start, end);
		const chapterLikeSlice = compacted.chapterLikes.slice(start, end);
		const prefsSlice = i === 0 ? compacted.preferences : null;

		const refById = new Map<number, SnapshotRef>();
		for (const group of [
			progressSlice,
			historySlice,
			bookmarkSlice,
			volumeLikeSlice,
			chapterLikeSlice
		]) {
			for (const entry of group) {
				for (const ref of entry.refs) refById.set(ref.id, ref);
			}
		}
		if (prefsSlice) {
			for (const ref of prefsSlice.refs) refById.set(ref.id, ref);
		}

		batches.push({
			progressUpdates: progressSlice.map((e) => e.update),
			historyUpdates: historySlice.map((e) => e.update),
			bookmarkUpdates: bookmarkSlice.map((e) => e.update),
			volumeLikeUpdates: volumeLikeSlice.map((e) => e.update),
			chapterLikeUpdates: chapterLikeSlice.map((e) => e.update),
			...(prefsSlice ? { preferencesUpdate: prefsSlice.update } : {}),
			refs: [...refById.values()]
		});
	}

	return batches;
}

/** Formats a CompactedUserSyncBatch into the minimal JSON body (omitting empty arrays). */
export function serializeSyncBatchBody(batch: CompactedUserSyncBatch): Record<string, unknown> {
	const body: Record<string, unknown> = {};
	if (batch.progressUpdates.length > 0) body.progressUpdates = batch.progressUpdates;
	if (batch.historyUpdates.length > 0) body.historyUpdates = batch.historyUpdates;
	if (batch.bookmarkUpdates.length > 0) body.bookmarkUpdates = batch.bookmarkUpdates;
	if (batch.volumeLikeUpdates.length > 0) body.volumeLikeUpdates = batch.volumeLikeUpdates;
	if (batch.chapterLikeUpdates.length > 0) body.chapterLikeUpdates = batch.chapterLikeUpdates;
	if (batch.preferencesUpdate) body.preferencesUpdate = batch.preferencesUpdate;
	return body;
}

/** Parses Retry-After header (seconds or HTTP date) into milliseconds, or 0 if invalid. */
export function parseRetryAfterMs(
	headerValue: string | null | undefined,
	now = Date.now()
): number {
	if (!headerValue) return 0;
	const trimmed = headerValue.trim();
	if (!trimmed) return 0;
	if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
		const seconds = Number(trimmed);
		return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 15 * 60_000) : 0;
	}
	const dateMs = Date.parse(trimmed);
	if (Number.isFinite(dateMs) && dateMs > now) {
		return Math.min(dateMs - now, 15 * 60_000);
	}
	return 0;
}
