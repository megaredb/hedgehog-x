import { browser } from '$app/environment';
import { db } from '$lib/client/db';
import { hydrate } from '$lib/client/db/hydrate';
import {
	clearLocalUserData,
	clearPendingUserActivity,
	clearSessionLocalState,
	countLocalUserData,
	countPendingUserMutations,
	getSyncOwner,
	setSyncOwner
} from '$lib/client/db/syncState';
import { createLogger } from '$lib/logger';
import { withCrossTabLock } from '$lib/client/web-locks';
import { audioVersionKey, broadcastProgressKey, isBroadcastProgressKey } from '$lib/audio-version';
import { reconcileBookmarkIds } from './bookmarkSync';
import { broadcastProgressSync } from './broadcastProgressSync';
import { guestAdoption } from './guestAdoption.svelte';
import { applyRemotePreferences, collectLocalPreferencesSnapshot } from './preferencesSync';
import { progressSync } from './progressSync.svelte';
import { syncEngine } from './syncEngine';
import { decideSyncAction, type SyncAction } from './syncPolicy';
import type { UserPreferencesRecord } from '$lib/settings/preferences';
import { readSharedSyncCooldown, syncCooldownMs, writeSharedSyncCooldown } from './syncBackoff';
import {
	mapServerBookToOfflineBook,
	mapServerVolumeToOfflineVolume,
	mapServerChapterToOfflineChapter,
	mapServerIllustrationToOfflineIllustration
} from './mappers';

const log = createLogger('Sync');
const MAX_SYNC_BATCH = 100;

type ServerVolume = typeof import('$lib/server/db/schema').volumes.$inferSelect;
type ServerChapter = typeof import('$lib/server/db/schema').chapters.$inferSelect;
type ServerIllustration = typeof import('$lib/server/db/schema').illustrations.$inferSelect;
type ServerChapterAudioVersion =
	typeof import('$lib/server/db/schema').chapterAudioVersions.$inferSelect;
type ServerAudioVersion = typeof import('$lib/server/db/schema').audioVersions.$inferSelect;
type ServerChapterMoment = typeof import('$lib/server/db/schema').chapterMoments.$inferSelect;

type ServerBookWithRelations = typeof import('$lib/server/db/schema').books.$inferSelect & {
	volumes: (ServerVolume & {
		chapters: ServerChapter[];
		illustrations: ServerIllustration[];
	})[];
	audioVersions?: ServerAudioVersion[];
	chapterAudioVersions?: ServerChapterAudioVersion[];
	chapterMoments?: ServerChapterMoment[];
};

export type UserSyncResult =
	| { status: 'skipped' | 'unauthenticated' | 'offline' | 'error' | 'not_modified' }
	| { status: 'synced'; action: Exclude<SyncAction, 'skip'>; userId: string };

export const LAST_USER_SYNC_STORAGE_KEY = 'hedgehog:last_user_sync_at';
const USER_SYNC_ETAG_KEY = 'hedgehog:user_sync_etag';

type UserSyncPayload = {
	authenticated?: boolean;
	userId?: string;
	userName?: string;
	isNewUser?: boolean;
	chapterLikes?: Array<{ chapterId: string; versionId?: string; createdAt?: number }>;
	volumeLikes?: Array<{ volumeId: string; createdAt?: number }>;
	listeningProgress?: Array<{
		chapterId: string;
		versionId?: string;
		progressSeconds: number;
		isCompleted?: boolean;
		updatedAt?: number;
	}>;
	listeningHistory?: Array<{
		id: string;
		chapterId: string;
		versionId?: string;
		startedAt: number;
		endedAt: number;
		startPositionSeconds: number;
		endPositionSeconds: number;
		listenedSeconds: number;
		isCompleted?: boolean;
	}>;
	bookmarks?: Array<{
		id: string;
		chapterId: string;
		broadcastId?: string | null;
		broadcastItemId?: string | null;
		versionId?: string;
		timestampSeconds: number;
		endTimestampSeconds?: number | null;
		note?: string;
		createdAt?: number;
	}>;
	broadcastProgress?: Array<{
		broadcastId: string;
		kind?: string;
		positionSeconds: number;
		isCompleted?: boolean;
		updatedAt?: number;
		chapterId?: string | null;
		versionId?: string;
		title?: string | null;
		coverUrl?: string | null;
		bookTitle?: string | null;
		volumeTitle?: string | null;
		durationSeconds?: number;
	}>;
	preferences?: Partial<UserPreferencesRecord> | null;
};

/**
 * Uploads guest/local data before the first authenticated sync. This prevents
 * a later authoritative replace from deleting data that only exists in Dexie.
 * The endpoint is idempotent (GREATEST/upsert/onConflictDoNothing).
 */
async function pushLocalUserData(fetchFn: typeof fetch): Promise<void> {
	const [rawProgress, rawHistory, bookmarks, volumeLikes, chapterLikes] = await Promise.all([
		db.progress.toArray(),
		db.history.toArray(),
		db.bookmarks.toArray(),
		db.volumeLikes.toArray(),
		db.chapterLikes.toArray()
	]);
	const progress = rawProgress.filter(
		(p) => !p.broadcastId && !isBroadcastProgressKey(p.chapterId)
	);
	const history = rawHistory.filter((h) => !h.broadcastId);
	const localPreferences = collectLocalPreferencesSnapshot();

	if (
		progress.length === 0 &&
		history.length === 0 &&
		bookmarks.length === 0 &&
		volumeLikes.length === 0 &&
		chapterLikes.length === 0 &&
		!localPreferences
	) {
		return;
	}

	const totalBatches = Math.max(
		1,
		Math.ceil(progress.length / MAX_SYNC_BATCH),
		Math.ceil(history.length / MAX_SYNC_BATCH),
		Math.ceil(bookmarks.length / MAX_SYNC_BATCH),
		Math.ceil(volumeLikes.length / MAX_SYNC_BATCH),
		Math.ceil(chapterLikes.length / MAX_SYNC_BATCH)
	);

	for (let i = 0; i < totalBatches; i++) {
		const start = i * MAX_SYNC_BATCH;
		const end = start + MAX_SYNC_BATCH;
		const res = await fetchFn('/api/user/sync', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				progressUpdates: progress.slice(start, end).map((p) => ({
					chapterId: p.baseChapterId ?? p.chapterId,
					versionId: p.versionId ?? 'default',
					progressSeconds: p.progressSeconds,
					isCompleted: p.isCompleted,
					updatedAt: p.updatedAt ?? Date.now()
				})),
				historyUpdates: history.slice(start, end).map((h) => ({
					id: h.id,
					chapterId: h.chapterId,
					versionId: h.versionId ?? 'default',
					startedAt: h.startedAt,
					endedAt: h.endedAt,
					startPositionSeconds: h.startPositionSeconds,
					endPositionSeconds: h.endPositionSeconds,
					listenedSeconds: h.listenedSeconds,
					isCompleted: h.isCompleted
				})),
				bookmarkUpdates: bookmarks.slice(start, end).map((b) => ({
					id: b.id,
					chapterId: b.chapterId,
					broadcastId: b.broadcastId ?? null,
					broadcastItemId: b.broadcastItemId ?? null,
					versionId: b.versionId ?? 'default',
					timestampSeconds: b.timestampSeconds,
					endTimestampSeconds: b.endTimestampSeconds ?? null,
					note: b.note,
					action: 'upsert'
				})),
				volumeLikeUpdates: volumeLikes.slice(start, end).map((l) => ({
					id: l.volumeId,
					volumeId: l.volumeId,
					action: 'like'
				})),
				chapterLikeUpdates: chapterLikes.slice(start, end).map((l) => ({
					id: l.chapterId,
					chapterId: l.baseChapterId ?? l.chapterId,
					versionId: l.versionId ?? 'default',
					action: 'like'
				})),
				...(i === 0 ? { preferencesUpdate: localPreferences ?? undefined } : {})
			})
		});

		if (!res.ok) {
			throw new Error(`Failed to adopt local user data: HTTP ${res.status}`);
		}
		if (typeof res.json === 'function') {
			try {
				const payload = (await res.json()) as { bookmarkIdMap?: Record<string, string> };
				await reconcileBookmarkIds(payload?.bookmarkIdMap);
			} catch {
				// Ignore non-JSON mock responses.
			}
		}
	}
}

type SnapshotResult =
	| { kind: 'ok'; payload: UserSyncPayload; userId: string; etag: string | null }
	| { kind: 'not_modified' }
	| { kind: 'unauthenticated' }
	| { kind: 'error'; status: number };

async function fetchSyncSnapshot(
	fetchFn: typeof fetch,
	options: { bypassEtag?: boolean } = {}
): Promise<SnapshotResult> {
	const owner = await getSyncOwner();
	const storedEtag =
		!options.bypassEtag && owner?.userId && typeof localStorage !== 'undefined'
			? localStorage.getItem(`${USER_SYNC_ETAG_KEY}:${owner.userId}`)
			: null;
	const headers: Record<string, string> = { Accept: 'application/json' };
	if (storedEtag) headers['If-None-Match'] = storedEtag;
	const res = await fetchFn('/api/user/sync', { headers });
	if (res.status === 304) return { kind: 'not_modified' };
	if (res.status === 401) return { kind: 'unauthenticated' };
	if (!res.ok) return { kind: 'error', status: res.status };
	const payload = (await res.json()) as UserSyncPayload;
	const userId = typeof payload.userId === 'string' ? payload.userId : '';
	if (!userId) return { kind: 'error', status: res.status };
	const nextEtag = res.headers?.get?.('etag') ?? null;
	return { kind: 'ok', payload, userId, etag: nextEtag };
}

async function hydrateUserSnapshot(
	payload: UserSyncPayload,
	decision: 'merge' | 'replace'
): Promise<void> {
	const purgeScope = decision === 'replace' ? ('all' as const) : undefined;
	const options = { allowEmptyPurge: decision === 'replace' };
	const [existingProgress, existingBookmarks, existingHistory] = await Promise.all([
		db.progress.toArray(),
		db.bookmarks.toArray(),
		db.history.toArray()
	]);
	const preservedBroadcastProgress = existingProgress.filter(
		(p) => Boolean(p.broadcastId) || isBroadcastProgressKey(p.chapterId)
	);
	const preservedBroadcastHistory = existingHistory.filter((h) => Boolean(h.broadcastId));
	const existingBookmarkMap = new Map(existingBookmarks.map((b) => [b.id, b]));

	const localBroadcastHistoryById = new Map<string, (typeof preservedBroadcastHistory)[number]>();
	for (const entry of preservedBroadcastHistory) {
		if (!entry.broadcastId) continue;
		const existing = localBroadcastHistoryById.get(entry.broadcastId);
		if (!existing || entry.endedAt > existing.endedAt) {
			localBroadcastHistoryById.set(entry.broadcastId, entry);
		}
	}
	const syncedBroadcastHistory: typeof preservedBroadcastHistory = [...preservedBroadcastHistory];
	for (const remoteBp of payload.broadcastProgress ?? []) {
		const remoteUpdatedAt = remoteBp.updatedAt ?? 0;
		if (remoteUpdatedAt <= 0 || (remoteBp.positionSeconds <= 0 && !remoteBp.isCompleted)) continue;
		const existingLocal = localBroadcastHistoryById.get(remoteBp.broadcastId);
		if (existingLocal) {
			if (remoteUpdatedAt > existingLocal.endedAt) {
				const idx = syncedBroadcastHistory.indexOf(existingLocal);
				if (idx !== -1) {
					syncedBroadcastHistory[idx] = {
						...existingLocal,
						endedAt: remoteUpdatedAt,
						endPositionSeconds: remoteBp.positionSeconds,
						isCompleted: Boolean(remoteBp.isCompleted || existingLocal.isCompleted),
						broadcastTitle: remoteBp.title ?? existingLocal.broadcastTitle,
						broadcastBookTitle: remoteBp.bookTitle ?? existingLocal.broadcastBookTitle,
						broadcastVolumeTitle: remoteBp.volumeTitle ?? existingLocal.broadcastVolumeTitle,
						broadcastCoverUrl: remoteBp.coverUrl ?? existingLocal.broadcastCoverUrl,
						broadcastDurationSeconds:
							remoteBp.durationSeconds ?? existingLocal.broadcastDurationSeconds,
						broadcastLive: remoteBp.kind === 'live'
					};
				}
			}
		} else {
			syncedBroadcastHistory.push({
				id: `broadcast:${remoteBp.broadcastId}`,
				chapterId: remoteBp.chapterId ?? broadcastProgressKey(remoteBp.broadcastId),
				versionId: remoteBp.versionId ?? 'default',
				startedAt: remoteUpdatedAt,
				endedAt: remoteUpdatedAt,
				startPositionSeconds: 0,
				endPositionSeconds: remoteBp.positionSeconds,
				listenedSeconds: remoteBp.positionSeconds,
				isCompleted: Boolean(remoteBp.isCompleted),
				broadcastId: remoteBp.broadcastId,
				broadcastLive: remoteBp.kind === 'live',
				broadcastTitle: remoteBp.title ?? undefined,
				broadcastBookTitle: remoteBp.bookTitle ?? undefined,
				broadcastVolumeTitle: remoteBp.volumeTitle ?? undefined,
				broadcastCoverUrl: remoteBp.coverUrl ?? undefined,
				broadcastHref: `/broadcasts/${remoteBp.broadcastId}`,
				broadcastDurationSeconds: remoteBp.durationSeconds ?? undefined
			});
		}
	}

	const hydratedHistory = [
		...(payload.listeningHistory ?? []).map((entry) => ({
			id: entry.id,
			chapterId: entry.chapterId,
			versionId: entry.versionId ?? 'default',
			startedAt: entry.startedAt,
			endedAt: entry.endedAt,
			startPositionSeconds: entry.startPositionSeconds,
			endPositionSeconds: entry.endPositionSeconds,
			listenedSeconds: entry.listenedSeconds,
			isCompleted: Boolean(entry.isCompleted)
		})),
		...syncedBroadcastHistory
	];

	const localBroadcastByKey = new Map(preservedBroadcastProgress.map((p) => [p.chapterId, p]));
	for (const remoteBp of payload.broadcastProgress ?? []) {
		const key = broadcastProgressKey(remoteBp.broadcastId);
		const localBp = localBroadcastByKey.get(key);
		const remoteUpdatedAt = remoteBp.updatedAt ?? 0;
		const localUpdatedAt = localBp?.updatedAt ?? 0;
		if (!localBp || remoteUpdatedAt >= localUpdatedAt) {
			localBroadcastByKey.set(key, {
				chapterId: key,
				baseChapterId: remoteBp.chapterId ?? key,
				versionId: remoteBp.versionId ?? 'default',
				broadcastId: remoteBp.broadcastId,
				broadcastLive: remoteBp.kind === 'live',
				broadcastTitle: remoteBp.title ?? localBp?.broadcastTitle,
				broadcastBookTitle: remoteBp.bookTitle ?? localBp?.broadcastBookTitle,
				broadcastVolumeTitle: remoteBp.volumeTitle ?? localBp?.broadcastVolumeTitle,
				broadcastCoverUrl: remoteBp.coverUrl ?? localBp?.broadcastCoverUrl,
				broadcastHref: `/broadcasts/${remoteBp.broadcastId}`,
				broadcastDurationSeconds: remoteBp.durationSeconds ?? localBp?.broadcastDurationSeconds,
				progressSeconds: remoteBp.positionSeconds,
				isCompleted: Boolean(remoteBp.isCompleted || localBp?.isCompleted),
				updatedAt: Math.max(remoteUpdatedAt, localUpdatedAt)
			});
		}
	}

	const existingChapterProgress = new Map(
		existingProgress
			.filter((p) => !p.broadcastId && !isBroadcastProgressKey(p.chapterId))
			.map((p) => [p.chapterId, p])
	);

	const mergedProgressMap = new Map<string, (typeof existingProgress)[number]>();
	for (const remote of payload.listeningProgress ?? []) {
		const key = audioVersionKey(remote.chapterId, remote.versionId ?? 'default');
		const local = existingChapterProgress.get(key);
		const remoteUpdatedAt = remote.updatedAt ?? 0;
		const localUpdatedAt = local?.updatedAt ?? 0;
		if (decision === 'merge' && local && localUpdatedAt > remoteUpdatedAt) {
			mergedProgressMap.set(key, {
				...local,
				isCompleted: Boolean(local.isCompleted || remote.isCompleted)
			});
		} else {
			mergedProgressMap.set(key, {
				chapterId: key,
				baseChapterId: remote.chapterId,
				versionId: remote.versionId ?? 'default',
				progressSeconds: remote.progressSeconds,
				isCompleted: Boolean(remote.isCompleted || (decision === 'merge' && local?.isCompleted)),
				updatedAt: remoteUpdatedAt
			});
		}
	}
	if (decision === 'merge') {
		for (const [key, local] of existingChapterProgress) {
			if (!mergedProgressMap.has(key)) mergedProgressMap.set(key, local);
		}
	}

	const hydratedProgress = [...mergedProgressMap.values(), ...localBroadcastByKey.values()];

	const hydratedBookmarks = (payload.bookmarks ?? []).map((bookmark) => {
		const existing = existingBookmarkMap.get(bookmark.id);
		return {
			id: bookmark.id,
			chapterId: bookmark.chapterId,
			broadcastId: bookmark.broadcastId ?? existing?.broadcastId ?? null,
			broadcastItemId: bookmark.broadcastItemId ?? existing?.broadcastItemId ?? null,
			versionId: bookmark.versionId ?? 'default',
			timestampSeconds: bookmark.timestampSeconds,
			endTimestampSeconds: bookmark.endTimestampSeconds ?? null,
			note: bookmark.note ?? '',
			createdAt: bookmark.createdAt ?? 0,
			...(existing?.broadcastId
				? {
						broadcastLive: existing.broadcastLive,
						broadcastTitle: existing.broadcastTitle,
						broadcastBookTitle: existing.broadcastBookTitle,
						broadcastVolumeTitle: existing.broadcastVolumeTitle,
						broadcastCoverUrl: existing.broadcastCoverUrl,
						broadcastHref: existing.broadcastHref
					}
				: {})
		};
	});

	await db.transaction(
		'rw',
		[db.chapterLikes, db.volumeLikes, db.progress, db.history, db.bookmarks],
		async () => {
			await Promise.all([
				hydrate(
					'chapterLikes',
					(payload.chapterLikes ?? []).map((like) => ({
						chapterId: audioVersionKey(like.chapterId, like.versionId ?? 'default'),
						baseChapterId: like.chapterId,
						versionId: like.versionId ?? 'default',
						createdAt: like.createdAt ?? 0
					})),
					purgeScope,
					options
				),
				hydrate(
					'volumeLikes',
					(payload.volumeLikes ?? []).map((like) => ({
						volumeId: like.volumeId,
						createdAt: like.createdAt ?? 0
					})),
					purgeScope,
					options
				),
				hydrate('progress', hydratedProgress, purgeScope, options),
				hydrate('history', hydratedHistory, purgeScope, options),
				hydrate('bookmarks', hydratedBookmarks, purgeScope, options)
			]);
		}
	);
	if (payload.preferences) {
		await applyRemotePreferences(payload.preferences).catch(() => {});
	}
}

async function flushPendingMutations(fetchFn: typeof fetch): Promise<void> {
	await Promise.allSettled([
		progressSync.awaitPendingEnqueues(),
		broadcastProgressSync.awaitPendingEnqueues()
	]);
	await syncEngine
		.flushAll({
			fetchFn,
			ignoreBackoff: true,
			includeBroadcastProgress: true,
			includeListenSessions: false
		})
		.catch(() => {});
}

async function resolveGuestAdoption(
	payload: UserSyncPayload,
	userId: string,
	localCounts: Awaited<ReturnType<typeof countLocalUserData>>,
	fetchFn: typeof fetch
): Promise<'merge' | 'replace'> {
	const shouldImport =
		payload.isNewUser === true ||
		(await guestAdoption.ask({
			userId,
			accountName: payload.userName,
			counts: localCounts
		})) === 'import';

	if (shouldImport) {
		// Upload the snapshot first; if it fails, keep everything and retry later.
		await pushLocalUserData(fetchFn);
		// The snapshot already contains the state; queued guest mutations are
		// now redundant and must not be replayed under this account.
		await clearPendingUserActivity();
		return 'merge';
	}
	await clearLocalUserData();
	await clearPendingUserActivity();
	return 'replace';
}

type SyncOwnerState = Awaited<ReturnType<typeof getSyncOwner>>;
type LocalSyncCounts = Awaited<ReturnType<typeof countLocalUserData>>;

type LoadedSyncState = {
	payload: UserSyncPayload;
	userId: string;
	etag: string | null;
	owner: SyncOwnerState;
	localCounts: LocalSyncCounts;
	pendingMutations: number;
};

type LoadSyncResult =
	| { kind: 'ok'; state: LoadedSyncState }
	| { kind: 'not_modified' }
	| { kind: 'unauthenticated' }
	| { kind: 'error' };

async function readSyncCounts() {
	return Promise.all([getSyncOwner(), countLocalUserData(), countPendingUserMutations()]);
}

/**
 * Fetch an authoritative snapshot and flush queued mutations first when the
 * same account has pending work, so a replace cannot race the local queue.
 */
async function loadSyncState(
	fetchFn: typeof fetch,
	options: { forcePull?: boolean } = {}
): Promise<LoadSyncResult> {
	let flushedBeforePull = false;
	if (syncEngine.isNetworkAvailable()) {
		await Promise.allSettled([
			progressSync.awaitPendingEnqueues(),
			broadcastProgressSync.awaitPendingEnqueues()
		]);
		const [ownerPre, , pendingPre] = await readSyncCounts();
		if (ownerPre?.userId && pendingPre > 0) {
			await flushPendingMutations(fetchFn);
			flushedBeforePull = true;
		}
	}
	const snapshot = await fetchSyncSnapshot(fetchFn, {
		bypassEtag: options.forcePull || flushedBeforePull
	});
	if (snapshot.kind === 'not_modified') {
		return { kind: 'not_modified' };
	}
	if (snapshot.kind === 'unauthenticated') {
		const owner = await getSyncOwner();
		if (owner?.userId) await clearSessionLocalState();
		return { kind: 'unauthenticated' };
	}
	if (snapshot.kind === 'error') {
		log.warn('User data sync failed with status ' + snapshot.status);
		return { kind: 'error' };
	}

	let payload = snapshot.payload;
	let etag = snapshot.etag;
	const userId = snapshot.userId;
	let [owner, localCounts, pendingMutations] = await readSyncCounts();

	if (!flushedBeforePull && owner?.userId === userId && pendingMutations > 0) {
		await flushPendingMutations(fetchFn);
		const refreshed = await fetchSyncSnapshot(fetchFn, { bypassEtag: true });
		if (refreshed.kind === 'unauthenticated') {
			await clearSessionLocalState();
			return { kind: 'unauthenticated' };
		}
		if (refreshed.kind === 'error') {
			log.warn('User data sync refresh failed with status ' + refreshed.status);
			return { kind: 'error' };
		}
		if (refreshed.kind === 'ok') {
			payload = refreshed.payload;
			etag = refreshed.etag;
		}
		[owner, localCounts, pendingMutations] = await readSyncCounts();
	}

	return { kind: 'ok', state: { payload, userId, etag, owner, localCounts, pendingMutations } };
}

async function decideAndApply(
	state: LoadedSyncState,
	fetchFn: typeof fetch
): Promise<'merge' | 'replace' | null> {
	const { payload, userId, owner, localCounts, pendingMutations } = state;
	const hasLocal = Object.values(localCounts).some((count) => count > 0);
	let decision = decideSyncAction({
		serverUserId: userId,
		localOwner: owner?.userId,
		hasLocalData: hasLocal,
		hasPendingMutations: pendingMutations > 0
	});

	if (decision === 'skip') return null;
	if (decision === 'switch') {
		// Never send the previous account's data or queue under the new user.
		await clearLocalUserData();
		await clearPendingUserActivity();
		decision = 'replace';
	}
	if (decision === 'merge' && (owner?.userId ?? null) === null && hasLocal) {
		// Guest -> authenticated. Never silently mix guest history into an account.
		decision = await resolveGuestAdoption(payload, userId, localCounts, fetchFn);
	} else if ((owner?.userId ?? null) === null && !hasLocal && pendingMutations > 0) {
		// Guest changed only preferences/history before signing in: adopt them under userId instead of orphaning.
		await db.syncQueue
			.filter((item) => (item.ownerUserId ?? null) === null)
			.modify({ ownerUserId: userId });
	}

	await hydrateUserSnapshot(payload, decision);
	await setSyncOwner(userId);
	if (state.etag && typeof localStorage !== 'undefined') {
		try {
			localStorage.setItem(`${USER_SYNC_ETAG_KEY}:${userId}`, state.etag);
		} catch {
			// Ignore storage errors.
		}
	}
	// The queue may contain mutations created before login/offline (or just adopted).
	await flushPendingMutations(fetchFn);
	return decision;
}

async function performUserDataSync(
	fetchFn: typeof fetch,
	options: { forcePull?: boolean } = {}
): Promise<UserSyncResult> {
	try {
		const loaded = await loadSyncState(fetchFn, options);
		if (loaded.kind === 'not_modified') {
			if (typeof localStorage !== 'undefined') {
				try {
					localStorage.setItem(LAST_USER_SYNC_STORAGE_KEY, String(Date.now()));
				} catch {
					// Ignore storage errors.
				}
			}
			return { status: 'not_modified' };
		}
		if (loaded.kind === 'unauthenticated') return { status: 'unauthenticated' };
		if (loaded.kind === 'error') return { status: 'error' };

		const decision = await decideAndApply(loaded.state, fetchFn);
		if (!decision) return { status: 'error' };
		if (typeof localStorage !== 'undefined') {
			try {
				localStorage.setItem(LAST_USER_SYNC_STORAGE_KEY, String(Date.now()));
			} catch {
				// Ignore storage errors.
			}
		}
		log.info(`User data synchronized (${decision}).`);
		return { status: 'synced', action: decision, userId: loaded.state.userId };
	} catch (error) {
		const offline =
			(typeof navigator !== 'undefined' && !navigator.onLine) || error instanceof TypeError;
		if (offline) {
			log.info('User data sync skipped (offline/retry later).', error);
			return { status: 'offline' };
		}
		log.error('User data sync failed with a programming error.', error);
		return { status: 'error' };
	}
}

let activeUserSync: Promise<UserSyncResult> | null = null;
let consecutiveSyncFailures = 0;
let nextSyncAttemptAt = 0;
let lastSyncFinishedAt = 0;
const SYNC_DEDUP_MS = 1000;

function withRequestTimeout(fetchFn: typeof fetch, timeoutMs = 20_000): typeof fetch {
	return ((input: RequestInfo | URL, init?: RequestInit) => {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		return fetchFn(input, { ...init, signal: controller.signal }).finally(() =>
			clearTimeout(timer)
		);
	}) as typeof fetch;
}

export const syncService = {
	/**
	 * Fetches book details with relations (volumes, chapters, illustrations).
	 * Supports ETag: skips hydration if 304 Not Modified.
	 */
	async syncBookDetails(bookId: string, fetchFn: typeof fetch = fetch) {
		try {
			const etagKey = 'book-etag:' + bookId;
			const hasLocalBook = Boolean(await db.books.get(bookId));
			const etag =
				hasLocalBook && typeof localStorage !== 'undefined' ? localStorage.getItem(etagKey) : null;
			const res = await fetchFn(`/api/books/${bookId}`, {
				headers: etag ? { 'If-None-Match': etag } : undefined
			});

			if (res.status === 304) {
				log.debug(`Book data for ${bookId} is up to date (304 Not Modified).`);
				return;
			}

			if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

			const nextEtag = res.headers.get('etag');
			const bookData: ServerBookWithRelations = await res.json();

			const offlineBook = mapServerBookToOfflineBook(bookData);
			const offlineVolumes = bookData.volumes.map(mapServerVolumeToOfflineVolume);
			const offlineChapters = bookData.volumes.flatMap((v) =>
				v.chapters.map(mapServerChapterToOfflineChapter)
			);
			const offlineIllustrations = bookData.volumes.flatMap((v) =>
				v.illustrations.map(mapServerIllustrationToOfflineIllustration)
			);
			const offlineChapterVersions = (bookData.chapterAudioVersions ?? []).map((version) => ({
				id: version.id,
				chapterId: version.chapterId,
				versionId: version.versionId,
				title: version.title,
				audioUrl: version.audioUrl,
				durationSeconds: version.durationSeconds,
				audioSizeBytes: version.audioSizeBytes ?? null,
				chapterStart: version.chapterStart,
				chapterEnd: version.chapterEnd
			}));
			const offlineChapterMoments = (bookData.chapterMoments ?? []).map((moment) => ({
				id: moment.id,
				chapterId: moment.chapterId,
				versionId: moment.versionId ?? 'default',
				title: moment.title,
				timestampSeconds: moment.timestampSeconds,
				illustrationId: moment.illustrationId ?? null,
				sortOrder: moment.sortOrder ?? 0
			}));

			const existingVolumes = await db.volumes.where('bookId').equals(bookId).toArray();
			const allVolumeIds = Array.from(
				new Set([...existingVolumes.map((v) => v.id), ...offlineVolumes.map((v) => v.id)])
			);
			const allChapterIds = offlineChapters.map((chapter) => chapter.id);

			await db.transaction(
				'rw',
				[
					db.books,
					db.volumes,
					db.chapters,
					db.chapterAudioVersions,
					db.illustrations,
					db.chapterMoments
				],
				async () => {
					await Promise.all([
						hydrate('books', offlineBook),
						hydrate('volumes', offlineVolumes, { index: 'bookId', values: [bookId] }),
						hydrate('chapters', offlineChapters, { index: 'volumeId', values: allVolumeIds }),
						hydrate('chapterAudioVersions', offlineChapterVersions, {
							index: 'chapterId',
							values: allChapterIds
						}),
						hydrate('illustrations', offlineIllustrations, {
							index: 'volumeId',
							values: allVolumeIds
						}),
						hydrate('chapterMoments', offlineChapterMoments, {
							index: 'chapterId',
							values: allChapterIds
						})
					]);
				}
			);

			if (nextEtag && typeof localStorage !== 'undefined') {
				try {
					localStorage.setItem(etagKey, nextEtag);
				} catch {
					// Ignore storage errors.
				}
			}

			log.info(`Book ${bookId} synchronized successfully.`);
		} catch (e) {
			log.info(`Offline: Reading book data for ${bookId} from Dexie.`, e);
		}
	},

	/**
	 * Synchronizes user data (likes, progress, bookmarks).
	 * Serialized: rapid navigations must not race ownership/purge decisions.
	 */
	async syncUserData(
		fetchFn: typeof fetch = fetch,
		options: { forcePull?: boolean } = {}
	): Promise<UserSyncResult> {
		if (!browser) return { status: 'skipped' };
		if (!syncEngine.isNetworkAvailable() && fetchFn === fetch) return { status: 'offline' };
		if (activeUserSync) return activeUserSync;

		const now = Date.now();
		if (!options.forcePull) {
			const sharedCooldown = readSharedSyncCooldown(now);
			if (nextSyncAttemptAt > now || sharedCooldown > now) {
				return { status: 'skipped' };
			}
			if (now - lastSyncFinishedAt < SYNC_DEDUP_MS) {
				return { status: 'skipped' };
			}
		}

		activeUserSync = withCrossTabLock('hedgehog:user-sync', () =>
			performUserDataSync(withRequestTimeout(fetchFn), options)
		)
			.then((result) => {
				if (result.status === 'error') {
					consecutiveSyncFailures += 1;
					nextSyncAttemptAt = Date.now() + syncCooldownMs(consecutiveSyncFailures);
					writeSharedSyncCooldown(nextSyncAttemptAt);
				} else if (result.status === 'synced' || result.status === 'not_modified') {
					consecutiveSyncFailures = 0;
					nextSyncAttemptAt = 0;
					writeSharedSyncCooldown(0);
				}
				return result;
			})
			.finally(() => {
				lastSyncFinishedAt = Date.now();
				activeUserSync = null;
			});

		return activeUserSync;
	}
};
