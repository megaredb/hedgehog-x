import {
	db,
	type OfflineBookmark,
	type OfflineMeta,
	type SyncItem
} from '$lib/features/offline-db';
import {
	getOwnerIdFrom,
	isMutationOwnedBy,
	USER_MUTATION_ACTIONS
} from '$lib/features/offline-db/syncState';
import { audioVersionKey, normalizeVersionId } from '$lib/entities/audio';
import { createLogger } from '$lib/shared/lib/logger';
import { withCrossTabLock } from '$lib/shared/lib/web-locks';
import {
	mergePreferencesPatches,
	normalizePreferencesPatch,
	type UserPreferencesPatch
} from '$lib/shared/settings';
import type { ListenHeartbeatPayload } from '$lib/features/client/analytics';
import {
	readSharedSyncCooldown,
	syncCooldownMs,
	writeSharedSyncCooldown
} from '$lib/features/services/syncBackoff';
import {
	MAX_LISTEN_CHUNK_SECONDS,
	MAX_SYNC_BATCH,
	buildCombinedSyncBatches,
	compactUserQueueItems,
	extractProgressUpdates,
	isBookmarkCreatedOffline,
	listenSessionMergeKey,
	mergeBroadcastProgress,
	mergeHistoryUpdates,
	mergeProgressUpdates,
	nextMonotonicTimestamp,
	normalizeBroadcastProgress,
	normalizeHistoryUpdate,
	normalizeListenSession,
	normalizeProgressUpdate,
	parseRetryAfterMs,
	serializeSyncBatchBody,
	toServerBookmarkUpdate,
	type CompactedUserSyncBatch,
	type QueuedBookmarkUpsertPayload,
	type QueuedBroadcastProgress,
	type QueuedHistoryUpdate,
	type QueuedProgressUpdate,
	type SnapshotRef
} from '$lib/features/services/syncQueueCompaction';

const log = createLogger('SyncEngine');

export const FAST_FLUSH_DEBOUNCE_MS = 600;
export const PLAYBACK_FLUSH_INTERVAL_MS = 30_000;
const KEEPALIVE_MAX_BYTES = 60_000;
const FORCE_OFFLINE_STORAGE_KEY = 'hedgehog:force-offline';

const USER_SYNC_ENDPOINT_ACTIONS: ReadonlyArray<SyncItem['action']> = USER_MUTATION_ACTIONS.filter(
	(action) => action !== 'UPDATE_BROADCAST_PROGRESS'
);

export type SyncFlushTier = 'fast' | 'playback';

export interface SyncFlushResult {
	synced: number;
	dropped: number;
	deferred: boolean;
	status?: number;
	error?: string;
}

export interface SyncEngineDb {
	meta?: {
		get(key: string): Promise<OfflineMeta | undefined>;
	};
	bookmarks?: {
		get(id: string): Promise<OfflineBookmark | undefined>;
		put(item: OfflineBookmark): Promise<unknown>;
		delete(id: string): Promise<void>;
	};
	syncQueue: {
		get(id: number): Promise<SyncItem | undefined>;
		add(item: SyncItem): Promise<unknown>;
		update(id: number, changes: Partial<SyncItem>): Promise<unknown>;
		delete(id: number): Promise<void>;
		bulkDelete?(keys: number[]): Promise<void>;
		toArray(): Promise<SyncItem[]>;
		where(index: 'action'): {
			equals(value: string): {
				toArray(): Promise<SyncItem[]>;
			};
			anyOf?(values: string[]): {
				toArray(): Promise<SyncItem[]>;
			};
		};
	};
}

export interface SyncEngineDeps {
	database?: SyncEngineDb;
	isOnline?: () => boolean;
	isForceOffline?: () => boolean;
	now?: () => number;
	useCrossTabLock?: boolean;
	reconcileBookmarkIds?: (map: unknown) => Promise<void>;
	fastDebounceMs?: number;
	playbackIntervalMs?: number;
}

function defaultIsOnline(): boolean {
	return typeof navigator === 'undefined' ? true : navigator.onLine;
}

function defaultIsForceOffline(): boolean {
	if (typeof localStorage === 'undefined') return false;
	try {
		return localStorage.getItem(FORCE_OFFLINE_STORAGE_KEY) === '1';
	} catch {
		return false;
	}
}

export async function reconcileBookmarkIdsInDb(
	bookmarkIdMap: unknown,
	bookmarksTable: SyncEngineDb['bookmarks'] = db.bookmarks
): Promise<void> {
	if (!bookmarksTable || !bookmarkIdMap || typeof bookmarkIdMap !== 'object') return;
	const entries = Object.entries(bookmarkIdMap as Record<string, unknown>).filter(
		(entry): entry is [string, string] =>
			typeof entry[0] === 'string' && typeof entry[1] === 'string' && entry[0] !== entry[1]
	);
	if (entries.length === 0) return;

	for (const [oldId, newId] of entries) {
		const existing = await bookmarksTable.get(oldId);
		if (!existing) continue;
		await bookmarksTable.put({ ...existing, id: newId });
		await bookmarksTable.delete(oldId);
	}
}

function isPermanentClientError(status: number): boolean {
	return status >= 400 && status < 500 && status !== 401 && status !== 429;
}

function isRetryableStatus(status: number): boolean {
	return status === 401 || status === 429 || status >= 500;
}

export interface SyncIdentitySnapshot {
	/** Monotonic version of the session identity, bumped on every change. */
	epoch: number;
	/** Session user id at capture time; undefined = identity not resolved yet. */
	userId: string | null | undefined;
}

export interface SyncIdentityTracker {
	readonly userId: string | null | undefined;
	readonly epoch: number;
	/** Records the resolved session identity; returns true when it differs. */
	set(userId: string | null): boolean;
	capture(): SyncIdentitySnapshot;
	/**
	 * True while a snapshot captured at sync start still belongs to the current
	 * session. With expectedUserId, also rejects a payload from another account.
	 */
	isCurrent(snapshot: SyncIdentitySnapshot, expectedUserId?: string): boolean;
}

/**
 * Identity fence shared by session and user sync. A delayed response for user A
 * must be dropped after the session switches to B (or logs out): the epoch check
 * catches every transition, including A→B→A, and the user id check catches a
 * payload issued for another account.
 */
export function createSyncIdentityTracker(initialUserId?: string | null): SyncIdentityTracker {
	let userId: string | null | undefined = initialUserId;
	let epoch = 0;

	return {
		get userId() {
			return userId;
		},
		get epoch() {
			return epoch;
		},
		set(nextUserId: string | null): boolean {
			if (userId === nextUserId) return false;
			// Resolving the initial "unknown" state to guest (no signed-in user) is
			// not an account transition and must not invalidate an in-flight guest
			// sync. A logout from a real user still bumps the epoch.
			const resolvedGuest = userId === undefined && nextUserId === null;
			userId = nextUserId;
			if (resolvedGuest) return false;
			epoch += 1;
			return true;
		},
		capture(): SyncIdentitySnapshot {
			return { epoch, userId };
		},
		isCurrent(snapshot: SyncIdentitySnapshot, expectedUserId?: string): boolean {
			if (snapshot.epoch !== epoch) return false;
			if (expectedUserId === undefined) return true;
			// No local signed-in identity yet (initial guest state or after logout):
			// a fresh server response may establish the account (guest adoption).
			// Any older request is already fenced by the epoch transition above.
			return userId === undefined || userId === null || userId === expectedUserId;
		}
	};
}

export function createSyncEngine(deps: SyncEngineDeps = {}) {
	const database = deps.database ?? (db as unknown as SyncEngineDb);
	const checkOnline = deps.isOnline ?? defaultIsOnline;
	const checkForceOffline = deps.isForceOffline ?? defaultIsForceOffline;
	const nowFn = deps.now ?? (() => Date.now());
	const useCrossTabLock = deps.useCrossTabLock ?? true;
	const reconcileIds =
		deps.reconcileBookmarkIds ?? ((map) => reconcileBookmarkIdsInDb(map, database.bookmarks));
	const fastDebounceMs = deps.fastDebounceMs ?? FAST_FLUSH_DEBOUNCE_MS;
	const playbackIntervalMs = deps.playbackIntervalMs ?? PLAYBACK_FLUSH_INTERVAL_MS;

	let writeChain: Promise<unknown> = Promise.resolve();
	let fastTimer: ReturnType<typeof setTimeout> | null = null;
	let playbackTimer: ReturnType<typeof setTimeout> | null = null;
	let retryTimer: ReturnType<typeof setTimeout> | null = null;
	let activeUserFlush: Promise<SyncFlushResult> | null = null;
	let activeBroadcastFlush: Promise<SyncFlushResult> | null = null;
	let activeListenFlush: Promise<SyncFlushResult> | null = null;
	let consecutiveFailures = 0;
	let nextAttemptAt = 0;
	let initialized = false;

	function isNetworkAvailable(): boolean {
		return checkOnline() && !checkForceOffline();
	}

	function withQueueWriteLock<T>(fn: () => Promise<T>): Promise<T> {
		const next = writeChain.then(fn, fn);
		writeChain = next.catch(() => {});
		return next;
	}

	async function deleteQueueIds(ids: number[]): Promise<void> {
		if (ids.length === 0) return;
		if (typeof database.syncQueue.bulkDelete === 'function') {
			await database.syncQueue.bulkDelete(ids);
		} else {
			for (const id of ids) await database.syncQueue.delete(id);
		}
	}

	async function queryActions(actions: ReadonlyArray<SyncItem['action']>): Promise<SyncItem[]> {
		const whereAction = database.syncQueue.where('action');
		if (actions.length === 1) {
			return whereAction.equals(actions[0]).toArray();
		}
		if (typeof whereAction.anyOf === 'function') {
			return whereAction.anyOf([...actions]).toArray();
		}
		const all = await database.syncQueue.toArray();
		const actionSet = new Set<string>(actions);
		return all.filter((item) => actionSet.has(item.action));
	}

	async function deleteRefsIfUnchanged(refs: ReadonlyArray<SnapshotRef>): Promise<boolean> {
		const toDelete: number[] = [];
		let mutatedMidFlight = false;
		for (const ref of refs) {
			const current = await database.syncQueue.get(ref.id);
			if (!current) continue;
			if (current.action === ref.action && current.timestamp === ref.timestamp) {
				toDelete.push(ref.id);
			} else {
				mutatedMidFlight = true;
			}
		}
		await deleteQueueIds(toDelete);
		return mutatedMidFlight;
	}

	function clearScheduledTimers(): void {
		if (fastTimer) {
			clearTimeout(fastTimer);
			fastTimer = null;
		}
		if (playbackTimer) {
			clearTimeout(playbackTimer);
			playbackTimer = null;
		}
		if (retryTimer) {
			clearTimeout(retryTimer);
			retryTimer = null;
		}
	}

	function activeCooldownUntil(): number {
		const now = nowFn();
		const shared = useCrossTabLock ? readSharedSyncCooldown(now) : 0;
		return Math.max(nextAttemptAt, shared);
	}

	function resetBackoff(): void {
		consecutiveFailures = 0;
		nextAttemptAt = 0;
		if (useCrossTabLock) writeSharedSyncCooldown(0);
		if (retryTimer) {
			clearTimeout(retryTimer);
			retryTimer = null;
		}
	}

	function recordFailure(retryAfterHeader?: string | null): void {
		const now = nowFn();
		consecutiveFailures += 1;
		const backoffMs = syncCooldownMs(consecutiveFailures);
		const retryAfterMs = parseRetryAfterMs(retryAfterHeader, now);
		const waitMs = Math.max(backoffMs, retryAfterMs);
		nextAttemptAt = now + waitMs;
		if (useCrossTabLock) writeSharedSyncCooldown(nextAttemptAt);

		// Parallel flushes (user/broadcast/listen) can each extend the cooldown.
		// Always re-arm the single retry timer so a shorter timer from an earlier
		// failure is replaced instead of firing inside the new cooldown and giving up.
		armRetryTimer(activeCooldownUntil());
	}

	function armRetryTimer(until: number): void {
		if (retryTimer) {
			clearTimeout(retryTimer);
			retryTimer = null;
		}
		if (!isNetworkAvailable()) return;
		const delayMs = Math.max(0, until - nowFn());
		retryTimer = setTimeout(() => {
			retryTimer = null;
			void flushAll();
		}, delayMs);
	}

	function scheduleRetryIfCooldownActive(): void {
		if (retryTimer || !isNetworkAvailable()) return;
		const cooldownUntil = activeCooldownUntil();
		if (cooldownUntil > nowFn()) armRetryTimer(cooldownUntil);
	}

	function scheduleFlush(tier: SyncFlushTier): void {
		if (!isNetworkAvailable()) return;

		const now = nowFn();
		const cooldownUntil = activeCooldownUntil();
		if (cooldownUntil > now) {
			if (!retryTimer) armRetryTimer(cooldownUntil);
			return;
		}

		if (tier === 'fast') {
			if (fastTimer) clearTimeout(fastTimer);
			fastTimer = setTimeout(() => {
				fastTimer = null;
				void flushAll();
			}, fastDebounceMs);
		} else if (!playbackTimer && !fastTimer) {
			playbackTimer = setTimeout(() => {
				playbackTimer = null;
				void flushAll();
			}, playbackIntervalMs);
		}
	}

	// ── Compacted Enqueue Methods ────────────────────────────────────────────

	async function enqueueProgress(
		rawUpdate: QueuedProgressUpdate,
		ownerUserId: string | null,
		options: { immediate?: boolean; keepalive?: boolean } = {}
	): Promise<void> {
		const now = nowFn();
		const update = normalizeProgressUpdate(rawUpdate, now);
		if (!update) return;
		const key = audioVersionKey(update.chapterId, update.versionId);

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['UPDATE_PROGRESS'])).filter((item) =>
				isMutationOwnedBy(item, ownerUserId)
			);

			let merged = update;
			let targetRow: SyncItem | null = null;
			const duplicateIds: number[] = [];

			for (const item of owned) {
				const extracted = extractProgressUpdates(item);
				const matching = extracted.filter(
					(entry) => audioVersionKey(entry.chapterId, entry.versionId) === key
				);
				if (matching.length === 0) continue;

				for (const m of matching) {
					merged = mergeProgressUpdates(m, merged);
				}

				if (extracted.length === 1 && !Array.isArray(item.payload)) {
					if (!targetRow) {
						targetRow = item;
					} else if (item.id !== undefined) {
						duplicateIds.push(item.id);
					}
				} else if (item.id !== undefined) {
					// Split legacy multi-chapter array row so other chapters are preserved.
					const others = extracted.filter(
						(entry) => audioVersionKey(entry.chapterId, entry.versionId) !== key
					);
					duplicateIds.push(item.id);
					for (const other of others) {
						await database.syncQueue.add({
							action: 'UPDATE_PROGRESS',
							payload: other,
							timestamp: other.updatedAt || item.timestamp,
							ownerUserId
						});
					}
				}
			}

			if (targetRow?.id !== undefined) {
				await database.syncQueue.update(targetRow.id, {
					payload: merged,
					timestamp: nextMonotonicTimestamp(now, targetRow.timestamp)
				});
			} else {
				await database.syncQueue.add({
					action: 'UPDATE_PROGRESS',
					payload: merged,
					timestamp: now,
					ownerUserId
				});
			}

			await deleteQueueIds(duplicateIds);
		});

		if (ownerUserId) {
			if (options.immediate) {
				void flushAll({ keepalive: options.keepalive });
			} else {
				scheduleFlush('playback');
			}
		}
	}

	async function enqueueHistory(
		rawUpdate: QueuedHistoryUpdate,
		ownerUserId: string | null,
		options: { immediate?: boolean } = {}
	): Promise<void> {
		const now = nowFn();
		const update = normalizeHistoryUpdate(rawUpdate);
		if (!update) return;

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['UPSERT_HISTORY'])).filter((item) =>
				isMutationOwnedBy(item, ownerUserId)
			);

			let merged = update;
			let targetRow: SyncItem | null = null;
			const duplicateIds: number[] = [];

			for (const item of owned) {
				const existing = normalizeHistoryUpdate(item.payload);
				if (!existing || existing.id !== update.id) continue;
				merged = mergeHistoryUpdates(existing, merged);
				if (!targetRow) {
					targetRow = item;
				} else if (item.id !== undefined) {
					duplicateIds.push(item.id);
				}
			}

			if (targetRow?.id !== undefined) {
				await database.syncQueue.update(targetRow.id, {
					payload: merged,
					timestamp: nextMonotonicTimestamp(now, targetRow.timestamp)
				});
			} else {
				await database.syncQueue.add({
					action: 'UPSERT_HISTORY',
					payload: merged,
					timestamp: now,
					ownerUserId
				});
			}

			await deleteQueueIds(duplicateIds);
		});

		if (ownerUserId) {
			if (options.immediate) {
				void flushAll();
			} else {
				scheduleFlush('playback');
			}
		}
	}

	async function enqueueVolumeLike(
		volumeId: string,
		liked: boolean,
		ownerUserId: string | null,
		options: { schedule?: boolean } = {}
	): Promise<void> {
		if (!volumeId) return;
		const now = nowFn();
		const action: SyncItem['action'] = liked ? 'LIKE_VOLUME' : 'UNLIKE_VOLUME';
		const payload = { id: volumeId, volumeId };

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['LIKE_VOLUME', 'UNLIKE_VOLUME'])).filter((item) => {
				if (!isMutationOwnedBy(item, ownerUserId)) return false;
				const p = (item.payload || {}) as { volumeId?: string; id?: string };
				return (p.volumeId || p.id) === volumeId;
			});

			const [first, ...rest] = owned;
			if (first?.id !== undefined) {
				await database.syncQueue.update(first.id, {
					action,
					payload,
					timestamp: nextMonotonicTimestamp(now, first.timestamp)
				});
				await deleteQueueIds(rest.map((r) => r.id).filter((id): id is number => id !== undefined));
			} else {
				await database.syncQueue.add({ action, payload, timestamp: now, ownerUserId });
			}
		});

		if (ownerUserId && options.schedule !== false) {
			scheduleFlush('fast');
		}
	}

	async function enqueueChapterLike(
		chapterId: string,
		versionId: string,
		liked: boolean,
		ownerUserId: string | null,
		options: { schedule?: boolean } = {}
	): Promise<void> {
		if (!chapterId) return;
		const now = nowFn();
		const normalizedVersion = normalizeVersionId(versionId);
		const key = audioVersionKey(chapterId, normalizedVersion);
		const action: SyncItem['action'] = liked ? 'LIKE_CHAPTER' : 'UNLIKE_CHAPTER';
		const payload = { id: key, chapterId, versionId: normalizedVersion };

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['LIKE_CHAPTER', 'UNLIKE_CHAPTER'])).filter((item) => {
				if (!isMutationOwnedBy(item, ownerUserId)) return false;
				const p = (item.payload || {}) as {
					chapterId?: string;
					id?: string;
					versionId?: string;
				};
				const cId = p.chapterId || p.id;
				if (!cId) return false;
				return audioVersionKey(cId, normalizeVersionId(p.versionId)) === key;
			});

			const [first, ...rest] = owned;
			if (first?.id !== undefined) {
				await database.syncQueue.update(first.id, {
					action,
					payload,
					timestamp: nextMonotonicTimestamp(now, first.timestamp)
				});
				await deleteQueueIds(rest.map((r) => r.id).filter((id): id is number => id !== undefined));
			} else {
				await database.syncQueue.add({ action, payload, timestamp: now, ownerUserId });
			}
		});

		if (ownerUserId && options.schedule !== false) {
			scheduleFlush('fast');
		}
	}

	async function enqueueBookmarkUpsert(
		bookmark: QueuedBookmarkUpsertPayload,
		ownerUserId: string | null,
		options: { createdOffline?: boolean; schedule?: boolean } = {}
	): Promise<void> {
		if (!bookmark?.id || !bookmark.chapterId) return;
		const now = nowFn();

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['ADD_BOOKMARK', 'REMOVE_BOOKMARK'])).filter((item) => {
				if (!isMutationOwnedBy(item, ownerUserId)) return false;
				const p = (item.payload || {}) as { id?: string };
				return p.id === bookmark.id;
			});

			const wasCreatedOffline = owned.some((item) => isBookmarkCreatedOffline(item));
			const createdOffline = Boolean(
				options.createdOffline || bookmark.createdOffline || wasCreatedOffline
			);
			const payload: QueuedBookmarkUpsertPayload = {
				...bookmark,
				versionId: normalizeVersionId(bookmark.versionId),
				...(createdOffline ? { createdOffline: true } : {})
			};

			const [first, ...rest] = owned;
			if (first?.id !== undefined) {
				await database.syncQueue.update(first.id, {
					action: 'ADD_BOOKMARK',
					payload,
					timestamp: nextMonotonicTimestamp(now, first.timestamp)
				});
				await deleteQueueIds(rest.map((r) => r.id).filter((id): id is number => id !== undefined));
			} else {
				await database.syncQueue.add({
					action: 'ADD_BOOKMARK',
					payload,
					timestamp: now,
					ownerUserId
				});
			}
		});

		if (ownerUserId && options.schedule !== false) {
			scheduleFlush('fast');
		}
	}

	async function enqueueBookmarkDelete(
		bookmarkId: string,
		ownerUserId: string | null,
		options: { schedule?: boolean } = {}
	): Promise<{ cancelled: boolean }> {
		if (!bookmarkId) return { cancelled: false };
		const now = nowFn();
		let cancelled = false;

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['ADD_BOOKMARK', 'REMOVE_BOOKMARK'])).filter((item) => {
				if (!isMutationOwnedBy(item, ownerUserId)) return false;
				const p = (item.payload || {}) as { id?: string };
				return p.id === bookmarkId;
			});

			const hasUnsyncedOfflineCreate = owned.some((item) => isBookmarkCreatedOffline(item));
			if (hasUnsyncedOfflineCreate) {
				// Created and deleted before ever reaching the server: cancel completely.
				await deleteQueueIds(owned.map((r) => r.id).filter((id): id is number => id !== undefined));
				cancelled = true;
				return;
			}

			const [first, ...rest] = owned;
			if (first?.id !== undefined) {
				await database.syncQueue.update(first.id, {
					action: 'REMOVE_BOOKMARK',
					payload: { id: bookmarkId },
					timestamp: nextMonotonicTimestamp(now, first.timestamp)
				});
				await deleteQueueIds(rest.map((r) => r.id).filter((id): id is number => id !== undefined));
			} else {
				await database.syncQueue.add({
					action: 'REMOVE_BOOKMARK',
					payload: { id: bookmarkId },
					timestamp: now,
					ownerUserId
				});
			}
		});

		if (!cancelled && ownerUserId && options.schedule !== false) {
			scheduleFlush('fast');
		}
		return { cancelled };
	}

	async function enqueuePreferences(
		rawPatch: UserPreferencesPatch,
		ownerUserId: string | null,
		options: { immediate?: boolean; tier?: SyncFlushTier; schedule?: boolean } = {}
	): Promise<boolean> {
		const now = nowFn();
		const patch = normalizePreferencesPatch(rawPatch, now);
		if (!patch) return false;

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['UPDATE_PREFERENCES']))
				.filter((item) => isMutationOwnedBy(item, ownerUserId))
				.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0) || (a.id ?? 0) - (b.id ?? 0));

			const patches: UserPreferencesPatch[] = [];
			for (const item of owned) {
				const existingPatch = normalizePreferencesPatch(item.payload, item.timestamp);
				if (existingPatch) patches.push(existingPatch);
			}
			patches.push(patch);

			const merged = mergePreferencesPatches(patches) ?? patch;
			const [first, ...rest] = owned;
			const maxPrevTs = owned.reduce((acc, item) => Math.max(acc, item.timestamp ?? 0), 0);
			const nextTs = nextMonotonicTimestamp(merged.updatedAt ?? now, maxPrevTs || undefined);

			if (first?.id !== undefined) {
				await database.syncQueue.update(first.id, {
					payload: merged,
					timestamp: nextTs
				});
				await deleteQueueIds(rest.map((r) => r.id).filter((id): id is number => id !== undefined));
			} else {
				await database.syncQueue.add({
					action: 'UPDATE_PREFERENCES',
					payload: merged,
					timestamp: nextTs,
					ownerUserId
				});
			}
		});

		if (ownerUserId && options.schedule !== false) {
			if (options.immediate) {
				void flushAll();
			} else {
				const onlyPlayerState =
					Object.keys(patch).every(
						(k) => k === 'lastPlayerState' || k === 'updatedAt' || k === 'fieldTimestamps'
					) && patch.lastPlayerState !== undefined;
				const tier = options.tier ?? (onlyPlayerState ? 'playback' : 'fast');
				scheduleFlush(tier);
			}
		}

		return true;
	}

	async function enqueueBroadcastProgress(
		rawUpdate: QueuedBroadcastProgress,
		ownerUserId: string | null,
		options: { immediate?: boolean; keepalive?: boolean } = {}
	): Promise<void> {
		const now = nowFn();
		const update = normalizeBroadcastProgress(rawUpdate, now);
		if (!update) return;

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['UPDATE_BROADCAST_PROGRESS'])).filter((item) => {
				if (!isMutationOwnedBy(item, ownerUserId)) return false;
				const p = normalizeBroadcastProgress(item.payload, item.timestamp);
				return p?.broadcastId === update.broadcastId;
			});

			let merged = update;
			for (const item of owned) {
				const existing = normalizeBroadcastProgress(item.payload, item.timestamp);
				if (existing) merged = mergeBroadcastProgress(existing, merged);
			}

			const [first, ...rest] = owned;
			if (first?.id !== undefined) {
				await database.syncQueue.update(first.id, {
					payload: merged,
					timestamp: nextMonotonicTimestamp(now, first.timestamp)
				});
				await deleteQueueIds(rest.map((r) => r.id).filter((id): id is number => id !== undefined));
			} else {
				await database.syncQueue.add({
					action: 'UPDATE_BROADCAST_PROGRESS',
					payload: merged,
					timestamp: now,
					ownerUserId
				});
			}
		});

		if (ownerUserId) {
			if (options.immediate) {
				void flushAll({ keepalive: options.keepalive });
			} else {
				scheduleFlush('playback');
			}
		}
	}

	async function enqueueListenSession(
		rawSession: ListenHeartbeatPayload,
		ownerUserId: string | null,
		options: { schedule?: boolean } = {}
	): Promise<void> {
		const now = nowFn();
		const session = normalizeListenSession(rawSession);
		if (!session) return;
		const key = listenSessionMergeKey(session);
		const pendingSegments = session.segments ? [...session.segments] : [];
		const sessionBase = { ...session };
		delete sessionBase.segments;

		await withQueueWriteLock(async () => {
			const owned = (await queryActions(['LISTEN_SESSION']))
				.filter((item) => isMutationOwnedBy(item, ownerUserId))
				.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0) || (a.id ?? 0) - (b.id ?? 0));

			let remaining = session.listenedSeconds;

			// Coalesce into an existing partial (< 300s) chunk of the same logical session.
			for (const item of owned) {
				if (remaining <= 0) break;
				const existing = normalizeListenSession(item.payload);
				if (!existing) continue;
				if (listenSessionMergeKey(existing) !== key) continue;
				const headroom = MAX_LISTEN_CHUNK_SECONDS - existing.listenedSeconds;
				if (headroom <= 0 || item.id === undefined) continue;

				const addSeconds = Math.min(headroom, remaining);
				remaining -= addSeconds;
				const mergedSegments =
					pendingSegments.length > 0 ? [...(existing.segments ?? []), ...pendingSegments] : [];
				await database.syncQueue.update(item.id, {
					payload: {
						...existing,
						bookId: existing.bookId ?? session.bookId,
						volumeId: existing.volumeId ?? session.volumeId,
						listenedSeconds: existing.listenedSeconds + addSeconds,
						...(mergedSegments.length > 0 ? { segments: mergedSegments } : {})
					},
					timestamp: nextMonotonicTimestamp(now, item.timestamp)
				});
				if (pendingSegments.length > 0) pendingSegments.length = 0;
			}

			while (remaining > 0) {
				const chunkSeconds = Math.min(MAX_LISTEN_CHUNK_SECONDS, remaining);
				remaining -= chunkSeconds;
				const chunkPayload = { ...sessionBase, listenedSeconds: chunkSeconds };
				if (pendingSegments.length > 0) chunkPayload.segments = [...pendingSegments];
				await database.syncQueue.add({
					action: 'LISTEN_SESSION',
					payload: chunkPayload,
					timestamp: now,
					ownerUserId
				});
				if (pendingSegments.length > 0) pendingSegments.length = 0;
			}
		});

		if (options.schedule !== false) {
			scheduleFlush('playback');
		}
	}

	/**
	 * Compacts legacy / duplicate rows already present in syncQueue for the
	 * given owner (e.g. after upgrading from the old non-compacting queue).
	 */
	async function compactOwnedQueue(explicitOwner?: string | null): Promise<number> {
		return withQueueWriteLock(async () => {
			const ownerUserId =
				explicitOwner !== undefined ? explicitOwner : await getOwnerIdFrom(database);
			const owned = (await database.syncQueue.toArray()).filter((item) =>
				isMutationOwnedBy(item, ownerUserId)
			);
			if (owned.length === 0) return 0;

			const beforeCount = owned.length;
			const userItems = owned.filter((item) => USER_SYNC_ENDPOINT_ACTIONS.includes(item.action));
			const broadcastItems = owned.filter((item) => item.action === 'UPDATE_BROADCAST_PROGRESS');
			const listenItems = owned.filter((item) => item.action === 'LISTEN_SESSION');

			// Detect whether compaction is actually needed before mutating IDB.
			const needsUserCompaction =
				userItems.some(
					(item) => item.action === 'UPDATE_PROGRESS' && Array.isArray(item.payload)
				) ||
				(() => {
					const compacted = compactUserQueueItems(userItems);
					const afterUser =
						compacted.progress.length +
						compacted.history.length +
						compacted.bookmarks.length +
						compacted.volumeLikes.length +
						compacted.chapterLikes.length +
						(compacted.preferences ? 1 : 0);
					return afterUser < userItems.length || compacted.dropRefs.length > 0;
				})();

			if (needsUserCompaction) {
				const compacted = compactUserQueueItems(userItems);
				const oldIds = userItems
					.map((item) => item.id)
					.filter((id): id is number => id !== undefined);
				await deleteQueueIds(oldIds);

				const now = nowFn();
				for (const entry of compacted.progress) {
					await database.syncQueue.add({
						action: 'UPDATE_PROGRESS',
						payload: entry.update,
						timestamp: entry.update.updatedAt || now,
						ownerUserId
					});
				}
				for (const entry of compacted.history) {
					await database.syncQueue.add({
						action: 'UPSERT_HISTORY',
						payload: entry.update,
						timestamp: entry.update.endedAt || now,
						ownerUserId
					});
				}
				for (const entry of compacted.bookmarks) {
					const createdOffline = userItems.some(
						(item) =>
							item.action === 'ADD_BOOKMARK' &&
							toServerBookmarkUpdate(item)?.id === entry.update.id &&
							isBookmarkCreatedOffline(item)
					);
					const entryTs =
						entry.refs.reduce((max, ref) => Math.max(max, ref.timestamp || 0), 0) || now;
					if (entry.update.action === 'upsert') {
						await database.syncQueue.add({
							action: 'ADD_BOOKMARK',
							payload: {
								...entry.update,
								...(createdOffline ? { createdOffline: true } : {})
							},
							timestamp: entryTs,
							ownerUserId
						});
					} else {
						await database.syncQueue.add({
							action: 'REMOVE_BOOKMARK',
							payload: { id: entry.update.id },
							timestamp: entryTs,
							ownerUserId
						});
					}
				}
				for (const entry of compacted.volumeLikes) {
					await database.syncQueue.add({
						action: entry.update.action === 'like' ? 'LIKE_VOLUME' : 'UNLIKE_VOLUME',
						payload: { id: entry.update.volumeId, volumeId: entry.update.volumeId },
						timestamp: entry.update.timestamp || now,
						ownerUserId
					});
				}
				for (const entry of compacted.chapterLikes) {
					await database.syncQueue.add({
						action: entry.update.action === 'like' ? 'LIKE_CHAPTER' : 'UNLIKE_CHAPTER',
						payload: {
							id: entry.update.id,
							chapterId: entry.update.chapterId,
							versionId: entry.update.versionId
						},
						timestamp: entry.update.timestamp || now,
						ownerUserId
					});
				}
				if (compacted.preferences) {
					await database.syncQueue.add({
						action: 'UPDATE_PREFERENCES',
						payload: compacted.preferences.update,
						timestamp: compacted.preferences.update.updatedAt || now,
						ownerUserId
					});
				}
			}

			// Compact duplicate broadcast progress rows if any.
			if (broadcastItems.length > 1) {
				const byBroadcast = new Map<string, QueuedBroadcastProgress>();
				for (const item of broadcastItems) {
					const parsed = normalizeBroadcastProgress(item.payload, item.timestamp);
					if (!parsed) continue;
					const existing = byBroadcast.get(parsed.broadcastId);
					byBroadcast.set(
						parsed.broadcastId,
						existing ? mergeBroadcastProgress(existing, parsed) : parsed
					);
				}
				if (byBroadcast.size < broadcastItems.length) {
					await deleteQueueIds(
						broadcastItems.map((i) => i.id).filter((id): id is number => id !== undefined)
					);
					for (const entry of byBroadcast.values()) {
						await database.syncQueue.add({
							action: 'UPDATE_BROADCAST_PROGRESS',
							payload: entry,
							timestamp: entry.updatedAt,
							ownerUserId
						});
					}
				}
			}

			// Compact LISTEN_SESSION rows into <=300s chunks per logical session.
			if (listenItems.length > 1) {
				const grouped = new Map<
					string,
					{ template: ListenHeartbeatPayload; totalSeconds: number; maxTs: number }
				>();
				let invalidCount = 0;
				for (const item of listenItems) {
					const parsed = normalizeListenSession(item.payload);
					if (!parsed) {
						invalidCount++;
						continue;
					}
					const key = listenSessionMergeKey(parsed);
					const existing = grouped.get(key);
					if (existing) {
						existing.totalSeconds += parsed.listenedSeconds;
						existing.maxTs = Math.max(existing.maxTs, item.timestamp);
						if (!existing.template.bookId && parsed.bookId)
							existing.template.bookId = parsed.bookId;
						if (!existing.template.volumeId && parsed.volumeId)
							existing.template.volumeId = parsed.volumeId;
						if (parsed.segments?.length) {
							existing.template.segments = [
								...(existing.template.segments ?? []),
								...parsed.segments
							];
						}
					} else {
						grouped.set(key, {
							template: parsed,
							totalSeconds: parsed.listenedSeconds,
							maxTs: item.timestamp
						});
					}
				}
				let expectedChunks = 0;
				for (const g of grouped.values()) {
					expectedChunks += Math.ceil(g.totalSeconds / MAX_LISTEN_CHUNK_SECONDS);
				}
				if (expectedChunks < listenItems.length || invalidCount > 0) {
					await deleteQueueIds(
						listenItems.map((i) => i.id).filter((id): id is number => id !== undefined)
					);
					for (const g of grouped.values()) {
						let left = g.totalSeconds;
						while (left > 0) {
							const chunk = Math.min(MAX_LISTEN_CHUNK_SECONDS, left);
							left -= chunk;
							await database.syncQueue.add({
								action: 'LISTEN_SESSION',
								payload: { ...g.template, listenedSeconds: chunk },
								timestamp: g.maxTs,
								ownerUserId
							});
						}
					}
				}
			}

			const afterOwned = (await database.syncQueue.toArray()).filter((item) =>
				isMutationOwnedBy(item, ownerUserId)
			);
			return Math.max(0, beforeCount - afterOwned.length);
		});
	}

	// ── Flush Logic ──────────────────────────────────────────────────────────

	async function sendUserSyncBatch(
		batch: CompactedUserSyncBatch,
		fetchFn: typeof fetch,
		keepalive: boolean
	): Promise<{ ok: boolean; status: number; retryAfter: string | null; networkError?: boolean }> {
		const rawBody = JSON.stringify(serializeSyncBatchBody(batch));
		const allowKeepalive = keepalive && rawBody.length <= KEEPALIVE_MAX_BYTES;
		try {
			const res = await fetchFn('/api/user/sync', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: rawBody,
				...(allowKeepalive ? { keepalive: true } : {})
			});
			if (res.ok && typeof res.json === 'function') {
				try {
					const payload = (await res.json()) as { bookmarkIdMap?: Record<string, string> };
					await reconcileIds(payload?.bookmarkIdMap);
				} catch {
					// Ignore non-JSON mock responses.
				}
			}
			return {
				ok: res.ok,
				status: res.status,
				retryAfter: res.headers?.get?.('retry-after') ?? null
			};
		} catch {
			return { ok: false, status: 0, retryAfter: null, networkError: true };
		}
	}

	function batchItemCount(batch: CompactedUserSyncBatch): number {
		return (
			batch.progressUpdates.length +
			batch.historyUpdates.length +
			batch.bookmarkUpdates.length +
			batch.volumeLikeUpdates.length +
			batch.chapterLikeUpdates.length +
			(batch.preferencesUpdate ? 1 : 0)
		);
	}

	function splitBatchByCategory(
		compacted: ReturnType<typeof compactUserQueueItems>,
		batchIndex: number
	): CompactedUserSyncBatch[] {
		const start = batchIndex * MAX_SYNC_BATCH;
		const end = start + MAX_SYNC_BATCH;
		const subBatches: CompactedUserSyncBatch[] = [];
		const empty = (): CompactedUserSyncBatch => ({
			progressUpdates: [],
			historyUpdates: [],
			bookmarkUpdates: [],
			volumeLikeUpdates: [],
			chapterLikeUpdates: [],
			refs: []
		});

		const progressSlice = compacted.progress.slice(start, end);
		if (progressSlice.length > 0) {
			subBatches.push({
				...empty(),
				progressUpdates: progressSlice.map((e) => e.update),
				refs: progressSlice.flatMap((e) => e.refs)
			});
		}
		const historySlice = compacted.history.slice(start, end);
		if (historySlice.length > 0) {
			subBatches.push({
				...empty(),
				historyUpdates: historySlice.map((e) => e.update),
				refs: historySlice.flatMap((e) => e.refs)
			});
		}
		const bookmarkSlice = compacted.bookmarks.slice(start, end);
		if (bookmarkSlice.length > 0) {
			subBatches.push({
				...empty(),
				bookmarkUpdates: bookmarkSlice.map((e) => e.update),
				refs: bookmarkSlice.flatMap((e) => e.refs)
			});
		}
		const volSlice = compacted.volumeLikes.slice(start, end);
		if (volSlice.length > 0) {
			subBatches.push({
				...empty(),
				volumeLikeUpdates: volSlice.map((e) => e.update),
				refs: volSlice.flatMap((e) => e.refs)
			});
		}
		const chSlice = compacted.chapterLikes.slice(start, end);
		if (chSlice.length > 0) {
			subBatches.push({
				...empty(),
				chapterLikeUpdates: chSlice.map((e) => e.update),
				refs: chSlice.flatMap((e) => e.refs)
			});
		}
		if (batchIndex === 0 && compacted.preferences) {
			subBatches.push({
				...empty(),
				preferencesUpdate: compacted.preferences.update,
				refs: compacted.preferences.refs
			});
		}
		return subBatches;
	}

	async function isolatePermanentFailure(
		compacted: ReturnType<typeof compactUserQueueItems>,
		batchIndex: number,
		fetchFn: typeof fetch
	): Promise<{ synced: number; dropped: number; deferred: boolean; status?: number }> {
		const categoryBatches = splitBatchByCategory(compacted, batchIndex);
		let synced = 0;
		let dropped = 0;

		for (const catBatch of categoryBatches) {
			const res = await sendUserSyncBatch(catBatch, fetchFn, false);
			if (res.ok) {
				await deleteRefsIfUnchanged(catBatch.refs);
				synced += batchItemCount(catBatch);
			} else if (res.networkError || isRetryableStatus(res.status)) {
				if (res.status === 429 || res.status >= 500) recordFailure(res.retryAfter);
				return { synced, dropped, deferred: true, status: res.status || undefined };
			} else {
				// Still permanent 4xx inside a single category: drop only this category's bad refs.
				log.warn(`Dropping invalid sync category batch after HTTP ${res.status}.`);
				await deleteRefsIfUnchanged(catBatch.refs);
				dropped += batchItemCount(catBatch);
			}
		}

		return { synced, dropped, deferred: false };
	}

	async function performUserMutationsFlush(
		fetchFn: typeof fetch,
		options: { keepalive?: boolean; ignoreBackoff?: boolean } = {}
	): Promise<SyncFlushResult> {
		if (!isNetworkAvailable() && fetchFn === fetch) {
			return { synced: 0, dropped: 0, deferred: true };
		}
		if (!options.ignoreBackoff && activeCooldownUntil() > nowFn()) {
			return { synced: 0, dropped: 0, deferred: true };
		}

		const ownerUserId = await getOwnerIdFrom(database);
		if (!ownerUserId) return { synced: 0, dropped: 0, deferred: false };

		// Normalize legacy array rows before batching so each ref belongs to one batch.
		await compactOwnedQueue(ownerUserId);

		const ownedItems = (await queryActions(USER_SYNC_ENDPOINT_ACTIONS)).filter((item) =>
			isMutationOwnedBy(item, ownerUserId)
		);
		if (ownedItems.length === 0) return { synced: 0, dropped: 0, deferred: false };

		const compacted = compactUserQueueItems(ownedItems);
		let dropped = 0;
		if (compacted.dropRefs.length > 0) {
			await deleteRefsIfUnchanged(compacted.dropRefs);
			dropped += compacted.dropRefs.length;
		}

		const batches = buildCombinedSyncBatches(compacted, MAX_SYNC_BATCH);
		if (batches.length === 0) {
			return { synced: 0, dropped, deferred: false };
		}

		let synced = 0;
		let anyMidFlightMutation = false;

		for (let i = 0; i < batches.length; i++) {
			const batch = batches[i];
			const res = await sendUserSyncBatch(batch, fetchFn, Boolean(options.keepalive));

			if (res.ok) {
				const mutated = await deleteRefsIfUnchanged(batch.refs);
				if (mutated) anyMidFlightMutation = true;
				synced += batchItemCount(batch);
				continue;
			}

			if (res.networkError) {
				log.info('User mutations sync postponed (offline/network error).');
				return { synced, dropped, deferred: true };
			}

			if (isRetryableStatus(res.status)) {
				if (res.status === 429 || res.status >= 500) {
					recordFailure(res.retryAfter);
				}
				log.warn(`User mutations sync deferred (HTTP ${res.status}).`);
				return { synced, dropped, deferred: true, status: res.status };
			}

			if (isPermanentClientError(res.status)) {
				if (batchItemCount(batch) > 1) {
					const isolated = await isolatePermanentFailure(compacted, i, fetchFn);
					synced += isolated.synced;
					dropped += isolated.dropped;
					if (isolated.deferred) {
						return { synced, dropped, deferred: true, status: isolated.status };
					}
				} else {
					log.warn(`Dropping invalid sync mutation after HTTP ${res.status}.`);
					await deleteRefsIfUnchanged(batch.refs);
					dropped += batchItemCount(batch);
				}
			}
		}

		if (synced > 0) {
			resetBackoff();
			log.info(`Synced ${synced} user mutation(s) in ${batches.length} batch(es).`);
		}
		if (anyMidFlightMutation && isNetworkAvailable()) {
			scheduleFlush('fast');
		}
		return { synced, dropped, deferred: false };
	}

	async function flushUserMutations(
		fetchFn: typeof fetch = fetch,
		options: { keepalive?: boolean; ignoreBackoff?: boolean } = {}
	): Promise<SyncFlushResult> {
		if (activeUserFlush) return activeUserFlush;
		const run = () => performUserMutationsFlush(fetchFn, options);
		activeUserFlush = (
			useCrossTabLock ? withCrossTabLock('hedgehog:user-sync-flush', run) : run()
		).finally(() => {
			activeUserFlush = null;
		});
		return activeUserFlush;
	}

	async function performBroadcastFlush(
		fetchFn: typeof fetch,
		options: { keepalive?: boolean; ignoreBackoff?: boolean } = {}
	): Promise<SyncFlushResult> {
		if (!isNetworkAvailable() && fetchFn === fetch) {
			return { synced: 0, dropped: 0, deferred: true };
		}
		if (!options.ignoreBackoff && activeCooldownUntil() > nowFn()) {
			return { synced: 0, dropped: 0, deferred: true };
		}

		const ownerUserId = await getOwnerIdFrom(database);
		if (!ownerUserId) return { synced: 0, dropped: 0, deferred: false };

		const items = (await queryActions(['UPDATE_BROADCAST_PROGRESS'])).filter((item) =>
			isMutationOwnedBy(item, ownerUserId)
		);
		if (items.length === 0) return { synced: 0, dropped: 0, deferred: false };

		const byBroadcast = new Map<string, { update: QueuedBroadcastProgress; refs: SnapshotRef[] }>();
		const dropRefs: SnapshotRef[] = [];

		for (const item of items) {
			const ref =
				item.id !== undefined
					? { id: item.id, action: item.action, timestamp: item.timestamp }
					: null;
			const parsed = normalizeBroadcastProgress(item.payload, item.timestamp);
			if (!parsed) {
				if (ref) dropRefs.push(ref);
				continue;
			}
			const existing = byBroadcast.get(parsed.broadcastId);
			if (existing) {
				existing.update = mergeBroadcastProgress(existing.update, parsed);
				if (ref) existing.refs.push(ref);
			} else {
				byBroadcast.set(parsed.broadcastId, { update: parsed, refs: ref ? [ref] : [] });
			}
		}

		let dropped = 0;
		if (dropRefs.length > 0) {
			await deleteRefsIfUnchanged(dropRefs);
			dropped += dropRefs.length;
		}

		let synced = 0;
		for (const { update, refs } of byBroadcast.values()) {
			try {
				const res = await fetchFn(
					`/api/broadcasts/${encodeURIComponent(update.broadcastId)}/progress`,
					{
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({
							kind: update.kind,
							positionSeconds: update.positionSeconds,
							isCompleted: update.isCompleted
						}),
						...(options.keepalive ? { keepalive: true } : {})
					}
				);

				if (res.ok) {
					await deleteRefsIfUnchanged(refs);
					synced += 1;
				} else if (res.status === 401 || res.status === 403 || res.status === 404) {
					// Session expired, access revoked, or broadcast deleted: drop silently.
					await deleteRefsIfUnchanged(refs);
					dropped += 1;
				} else if (isPermanentClientError(res.status)) {
					await deleteRefsIfUnchanged(refs);
					dropped += 1;
				} else {
					if (res.status === 429 || res.status >= 500) {
						recordFailure(res.headers?.get?.('retry-after'));
					}
					return { synced, dropped, deferred: true, status: res.status };
				}
			} catch {
				return { synced, dropped, deferred: true };
			}
		}

		return { synced, dropped, deferred: false };
	}

	async function flushBroadcastProgress(
		fetchFn: typeof fetch = fetch,
		options: { keepalive?: boolean; ignoreBackoff?: boolean } = {}
	): Promise<SyncFlushResult> {
		if (activeBroadcastFlush) return activeBroadcastFlush;
		const run = () => performBroadcastFlush(fetchFn, options);
		activeBroadcastFlush = (
			useCrossTabLock ? withCrossTabLock('hedgehog:broadcast-sync-flush', run) : run()
		).finally(() => {
			activeBroadcastFlush = null;
		});
		return activeBroadcastFlush;
	}

	async function performListenSessionsFlush(
		fetchFn: typeof fetch,
		options: { keepalive?: boolean; ignoreBackoff?: boolean } = {}
	): Promise<SyncFlushResult> {
		if (!isNetworkAvailable() && fetchFn === fetch) {
			return { synced: 0, dropped: 0, deferred: true };
		}
		if (!options.ignoreBackoff && activeCooldownUntil() > nowFn()) {
			return { synced: 0, dropped: 0, deferred: true };
		}

		const ownerUserId = await getOwnerIdFrom(database);
		await compactOwnedQueue(ownerUserId);

		const queued = (await queryActions(['LISTEN_SESSION']))
			.filter((item) => isMutationOwnedBy(item, ownerUserId))
			.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0) || (a.id ?? 0) - (b.id ?? 0));
		if (queued.length === 0) return { synced: 0, dropped: 0, deferred: false };

		const valid: Array<{ id?: number; timestamp: number; session: ListenHeartbeatPayload }> = [];
		const invalidIds: number[] = [];

		for (const item of queued) {
			const session = normalizeListenSession(item.payload);
			if (session) {
				valid.push({ id: item.id, timestamp: item.timestamp, session });
			} else if (item.id !== undefined) {
				invalidIds.push(item.id);
			}
		}

		await deleteQueueIds(invalidIds);
		let dropped = invalidIds.length;
		if (valid.length === 0) return { synced: 0, dropped, deferred: false };

		let synced = 0;
		for (let i = 0; i < valid.length; i += MAX_SYNC_BATCH) {
			const chunk = valid.slice(i, i + MAX_SYNC_BATCH);
			const rawBody = JSON.stringify({ sessions: chunk.map((entry) => entry.session) });
			const allowKeepalive = Boolean(options.keepalive) && rawBody.length <= KEEPALIVE_MAX_BYTES;
			let res: Response;
			try {
				res = await fetchFn('/api/analytics/listen', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: rawBody,
					...(allowKeepalive ? { keepalive: true } : {})
				});
			} catch {
				return { synced, dropped, deferred: true };
			}

			if (res.ok) {
				// Additive CAS: if more seconds were merged into a row mid-flight, keep the delta!
				for (const entry of chunk) {
					if (entry.id === undefined) continue;
					const current = await database.syncQueue.get(entry.id);
					if (!current || current.action !== 'LISTEN_SESSION') continue;
					if (current.timestamp === entry.timestamp) {
						await database.syncQueue.delete(entry.id);
					} else {
						const currentSession = normalizeListenSession(current.payload);
						const remaining =
							(currentSession?.listenedSeconds ?? 0) - entry.session.listenedSeconds;
						if (remaining <= 0) {
							await database.syncQueue.delete(entry.id);
						} else if (currentSession) {
							const nextPayload = { ...currentSession, listenedSeconds: remaining };
							const sentSegments = entry.session.segments ?? [];
							if (sentSegments.length > 0) {
								const currentSegments = currentSession.segments ?? [];
								const nextSegments = currentSegments.slice(sentSegments.length);
								if (nextSegments.length > 0) nextPayload.segments = nextSegments;
								else delete nextPayload.segments;
							}
							await database.syncQueue.update(entry.id, {
								payload: nextPayload,
								timestamp: nextMonotonicTimestamp(nowFn(), current.timestamp)
							});
						}
					}
				}
				synced += chunk.length;
			} else if (isPermanentClientError(res.status)) {
				await deleteQueueIds(chunk.map((e) => e.id).filter((id): id is number => id !== undefined));
				dropped += chunk.length;
			} else {
				if (res.status === 429 || res.status >= 500) {
					recordFailure(res.headers?.get?.('retry-after'));
				}
				return { synced, dropped, deferred: true, status: res.status };
			}
		}

		return { synced, dropped, deferred: false };
	}

	async function flushListenSessions(
		fetchFn: typeof fetch = fetch,
		options: { keepalive?: boolean; ignoreBackoff?: boolean } = {}
	): Promise<SyncFlushResult> {
		if (activeListenFlush) return activeListenFlush;
		const run = () => performListenSessionsFlush(fetchFn, options);
		activeListenFlush = (
			useCrossTabLock ? withCrossTabLock('hedgehog:listen-sync-flush', run) : run()
		).finally(() => {
			activeListenFlush = null;
		});
		return activeListenFlush;
	}

	async function flushAll(
		options: {
			fetchFn?: typeof fetch;
			keepalive?: boolean;
			ignoreBackoff?: boolean;
			includeBroadcastProgress?: boolean;
			includeListenSessions?: boolean;
		} = {}
	): Promise<SyncFlushResult> {
		if (fastTimer) {
			clearTimeout(fastTimer);
			fastTimer = null;
		}
		if (playbackTimer) {
			clearTimeout(playbackTimer);
			playbackTimer = null;
		}
		if (options.ignoreBackoff) resetBackoff();

		const fetchFn = options.fetchFn ?? fetch;
		const flushOpts = {
			keepalive: options.keepalive,
			ignoreBackoff: options.ignoreBackoff
		};

		const tasks: Array<Promise<SyncFlushResult>> = [flushUserMutations(fetchFn, flushOpts)];
		if (options.includeBroadcastProgress !== false) {
			tasks.push(flushBroadcastProgress(fetchFn, flushOpts));
		}
		if (options.includeListenSessions !== false) {
			tasks.push(flushListenSessions(fetchFn, flushOpts));
		}

		const results = await Promise.all(tasks);
		const synced = results.reduce((sum, r) => sum + r.synced, 0);
		const dropped = results.reduce((sum, r) => sum + r.dropped, 0);
		const deferred = results.some((r) => r.deferred);
		const firstStatus = results.find((r) => r.status)?.status;
		// A deferred flush during an active cooldown must always leave a retry
		// behind (e.g. the cooldown came from another tab or an earlier timer).
		if (!options.ignoreBackoff && deferred) scheduleRetryIfCooldownActive();
		return { synced, dropped, deferred, status: firstStatus };
	}

	function init(options: { onReconnect?: () => void } = {}): void {
		if (typeof window === 'undefined' || initialized) return;
		initialized = true;

		void compactOwnedQueue().catch(() => {});

		const handleReconnect = () => {
			if (!isNetworkAvailable()) return;
			resetBackoff();
			void flushAll({ ignoreBackoff: true }).finally(() => {
				options.onReconnect?.();
			});
		};

		window.addEventListener('online', handleReconnect);
		window.addEventListener('hedgehog:force-offline-change', (event) => {
			const enabled = (event as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
			if (enabled === true) {
				clearScheduledTimers();
			} else if (enabled === false) {
				handleReconnect();
			}
		});
		window.addEventListener('pagehide', () => {
			if (isNetworkAvailable()) void flushAll({ keepalive: true });
		});
		window.addEventListener('beforeunload', () => {
			if (isNetworkAvailable()) void flushAll({ keepalive: true });
		});
		if (typeof document !== 'undefined') {
			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'hidden') {
					if (isNetworkAvailable()) void flushAll({ keepalive: true });
				} else if (isNetworkAvailable()) {
					void flushAll();
				}
			});
		}
	}

	return {
		isNetworkAvailable,
		enqueueProgress,
		enqueueHistory,
		enqueueVolumeLike,
		enqueueChapterLike,
		enqueueBookmarkUpsert,
		enqueueBookmarkDelete,
		enqueuePreferences,
		enqueueBroadcastProgress,
		enqueueListenSession,
		compactOwnedQueue,
		scheduleFlush,
		clearScheduledTimers,
		resetBackoff,
		flushUserMutations,
		flushBroadcastProgress,
		flushListenSessions,
		flushAll,
		init
	};
}

export const syncEngine = createSyncEngine();
