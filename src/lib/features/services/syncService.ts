import { browser } from '$app/environment';
import { db } from '$lib/features/offline-db';
import { hydrate } from '$lib/features/offline-db/hydrate';
import { loadCachedSession } from '$lib/features/client/auth-storage';
import {
	clearLocalUserData,
	clearPendingUserActivity,
	clearSessionLocalState,
	countLocalUserData,
	countPendingUserMutations,
	getSyncOwner,
	setSyncOwner
} from '$lib/features/offline-db/syncState';
import { createLogger } from '$lib/shared/lib/logger';
import { withCrossTabLock } from '$lib/shared/lib/web-locks';
import { audioVersionKey, broadcastProgressKey, isBroadcastProgressKey } from '$lib/entities/audio';
import { reconcileBookmarkIds } from '$lib/features/services/bookmarkSync';
import { broadcastProgressSync } from '$lib/features/services/broadcastProgressSync';
import { guestAdoption } from '$lib/features/services/guestAdoption.svelte';
import {
	applyRemotePreferences,
	collectLocalPreferencesSnapshot
} from '$lib/features/services/preferencesSync';
import { progressSync } from '$lib/features/services/progressSync.svelte';
import {
	syncEngine,
	createSyncIdentityTracker,
	type SyncIdentitySnapshot
} from '$lib/features/services/syncEngine';
import { decideSyncAction, type SyncAction } from '$lib/features/services/syncPolicy';
import type { UserPreferencesRecord } from '$lib/shared/settings';
import {
	readSharedSyncCooldown,
	syncCooldownMs,
	writeSharedSyncCooldown
} from '$lib/features/services/syncBackoff';
import {
	mapServerBookToOfflineBook,
	mapServerVolumeToOfflineVolume,
	mapServerChapterToOfflineChapter,
	mapServerIllustrationToOfflineIllustration
} from '$lib/features/services/mappers';
import { setBookDetailsSyncHandler } from '$lib/shared/lib/bookDetailsBridge';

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
	fetchFn: typeof fetch,
	identity: SyncIdentitySnapshot
): Promise<'merge' | 'replace'> {
	assertIdentityCurrent(identity, userId);
	const shouldImport =
		payload.isNewUser === true ||
		(await guestAdoption.ask({
			userId,
			accountName: payload.userName,
			counts: localCounts
		})) === 'import';
	assertIdentityCurrent(identity, userId);

	if (shouldImport) {
		// Upload the snapshot first; if it fails, keep everything and retry later.
		await pushLocalUserData(fetchFn);
		assertIdentityCurrent(identity, userId);
		// The snapshot already contains the state; queued guest mutations are
		// now redundant and must not be replayed under this account.
		await clearPendingUserActivity();
		return 'merge';
	}
	assertIdentityCurrent(identity, userId);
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
	| { kind: 'error' }
	| { kind: 'stale' };

async function readSyncCounts() {
	return Promise.all([getSyncOwner(), countLocalUserData(), countPendingUserMutations()]);
}

/**
 * Fetch an authoritative snapshot and flush queued mutations first when the
 * same account has pending work, so a replace cannot race the local queue.
 */
async function loadSyncState(
	fetchFn: typeof fetch,
	options: { forcePull?: boolean } = {},
	identity: SyncIdentitySnapshot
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
		if (!syncIdentity.isCurrent(identity)) return { kind: 'stale' };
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
	// The response must belong to the still-current session, not to a user who
	// signed out or switched accounts while the request was in flight.
	assertIdentityCurrent(identity, userId);
	let [owner, localCounts, pendingMutations] = await readSyncCounts();

	if (!flushedBeforePull && owner?.userId === userId && pendingMutations > 0) {
		await flushPendingMutations(fetchFn);
		const refreshed = await fetchSyncSnapshot(fetchFn, { bypassEtag: true });
		if (refreshed.kind === 'unauthenticated') {
			if (!syncIdentity.isCurrent(identity)) return { kind: 'stale' };
			await clearSessionLocalState();
			return { kind: 'unauthenticated' };
		}
		if (refreshed.kind === 'error') {
			log.warn('User data sync refresh failed with status ' + refreshed.status);
			return { kind: 'error' };
		}
		if (refreshed.kind === 'ok') {
			if (refreshed.userId !== userId) return { kind: 'stale' };
			payload = refreshed.payload;
			etag = refreshed.etag;
			assertIdentityCurrent(identity, userId);
		}
		[owner, localCounts, pendingMutations] = await readSyncCounts();
	}

	assertIdentityCurrent(identity, userId);
	return { kind: 'ok', state: { payload, userId, etag, owner, localCounts, pendingMutations } };
}

async function decideAndApply(
	state: LoadedSyncState,
	fetchFn: typeof fetch,
	identity: SyncIdentitySnapshot
): Promise<'merge' | 'replace' | null> {
	const { payload, userId, owner, localCounts, pendingMutations } = state;
	assertIdentityCurrent(identity, userId);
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
	assertIdentityCurrent(identity, userId);
	if (decision === 'merge' && (owner?.userId ?? null) === null && hasLocal) {
		// Guest -> authenticated. Never silently mix guest history into an account.
		decision = await resolveGuestAdoption(payload, userId, localCounts, fetchFn, identity);
	} else if ((owner?.userId ?? null) === null && !hasLocal && pendingMutations > 0) {
		// Guest changed only preferences/history before signing in: adopt them under userId instead of orphaning.
		await db.syncQueue
			.filter((item) => (item.ownerUserId ?? null) === null)
			.modify({ ownerUserId: userId });
	}

	assertIdentityCurrent(identity, userId);
	await hydrateUserSnapshot(payload, decision);
	// Hydration can take a while (Dexie transaction). If the session switched
	// mid-write, never stamp the new identity's owner over the old payload.
	assertIdentityCurrent(identity, userId);
	await setSyncOwner(userId);
	assertIdentityCurrent(identity, userId);
	if (state.etag && typeof localStorage !== 'undefined') {
		try {
			localStorage.setItem(`${USER_SYNC_ETAG_KEY}:${userId}`, state.etag);
		} catch {
			// Ignore storage errors.
		}
	}
	// The queue may contain mutations created before login/offline (or just adopted).
	await flushPendingMutations(fetchFn);
	assertIdentityCurrent(identity, userId);
	return decision;
}

async function performUserDataSync(
	fetchFn: typeof fetch,
	options: { forcePull?: boolean } = {},
	run: { identity: SyncIdentitySnapshot; controller: AbortController }
): Promise<UserSyncResult> {
	const { identity, controller } = run;
	try {
		const loaded = await loadSyncState(fetchFn, options, identity);
		if (loaded.kind === 'stale') return { status: 'skipped' };
		if (loaded.kind === 'not_modified') {
			if (!syncIdentity.isCurrent(identity)) return { status: 'skipped' };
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

		const decision = await decideAndApply(loaded.state, fetchFn, identity);
		if (!decision) return { status: 'error' };
		if (!syncIdentity.isCurrent(identity, loaded.state.userId)) return { status: 'skipped' };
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
		if (
			error instanceof StaleSyncIdentityError ||
			controller.signal.aborted ||
			!syncIdentity.isCurrent(identity)
		) {
			log.info('User data sync skipped (session identity changed).');
			return { status: 'skipped' };
		}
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

type ActiveUserSync = {
	epoch: number;
	controller: AbortController;
	promise: Promise<UserSyncResult>;
};

const syncIdentity = createSyncIdentityTracker(loadCachedSession()?.user?.id ?? undefined);

let activeUserSync: ActiveUserSync | null = null;
let pendingIdentityReset: Promise<void> = Promise.resolve();
let consecutiveSyncFailures = 0;
let nextSyncAttemptAt = 0;
let lastSyncFinishedAt = 0;
const SYNC_DEDUP_MS = 1000;

class StaleSyncIdentityError extends Error {
	constructor() {
		super('Sync session identity changed');
		this.name = 'StaleSyncIdentityError';
	}
}

function assertIdentityCurrent(snapshot: SyncIdentitySnapshot, userId: string): void {
	if (!syncIdentity.isCurrent(snapshot, userId)) throw new StaleSyncIdentityError();
}

function resetUserSyncBackoff(): void {
	consecutiveSyncFailures = 0;
	nextSyncAttemptAt = 0;
	writeSharedSyncCooldown(0);
}

/**
 * A session identity change (login, A→B switch, logout) fences every in-flight
 * user sync: the active request is aborted, its dedup promise is dropped, and
 * new syncs wait for the stale run to settle (and for an account switch purge)
 * before they may load local state. Without this, A's delayed response can
 * hydrate A's rows and rewrite meta.syncOwner after the session already is B.
 */
function handleSessionIdentityChange(userId: string | null): Promise<void> {
	const previous = syncIdentity.userId;
	if (syncIdentity.set(userId)) {
		const stale = activeUserSync;
		activeUserSync = null;
		stale?.controller.abort();
		guestAdoption.cancel();
		resetUserSyncBackoff();
		lastSyncFinishedAt = 0;
		const shouldPurge = typeof previous === 'string' && previous !== userId;
		pendingIdentityReset = pendingIdentityReset
			.catch(() => {})
			.then(async () => {
				if (stale) await stale.promise.catch(() => {});
				if (shouldPurge) await clearSessionLocalState().catch(() => {});
			})
			.catch(() => {});
	}
	return pendingIdentityReset;
}

function withRequestTimeout(
	fetchFn: typeof fetch,
	timeoutMs = 20_000,
	outerSignal?: AbortSignal
): typeof fetch {
	return ((input: RequestInfo | URL, init?: RequestInit) => {
		const controller = new AbortController();
		const abortFromOuter = () => controller.abort(outerSignal?.reason);
		if (outerSignal?.aborted) abortFromOuter();
		else outerSignal?.addEventListener('abort', abortFromOuter, { once: true });
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		const signal =
			init?.signal && typeof AbortSignal.any === 'function'
				? AbortSignal.any([controller.signal, init.signal])
				: controller.signal;
		return fetchFn(input, { ...init, signal }).finally(() => {
			clearTimeout(timer);
			outerSignal?.removeEventListener('abort', abortFromOuter);
		});
	}) as typeof fetch;
}

export const syncService = {
	/** Must be called when the signed-in session identity changes (see session.svelte.ts). */
	handleSessionIdentityChange,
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
		options: { forcePull?: boolean; expectedUserId?: string } = {}
	): Promise<UserSyncResult> {
		if (!browser) return { status: 'skipped' };
		// The reactive session passes its current user id on every trigger; keep the
		// identity fence in sync even if the session effect has not run yet.
		if (options.expectedUserId !== undefined) {
			handleSessionIdentityChange(options.expectedUserId);
		}
		if (!syncEngine.isNetworkAvailable() && fetchFn === fetch) return { status: 'offline' };
		if (activeUserSync) {
			if (activeUserSync.epoch === syncIdentity.epoch) return activeUserSync.promise;
			// A run from a previous identity is still settling; never hand it to the new one.
			activeUserSync = null;
		}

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

		const epoch = syncIdentity.epoch;
		const controller = new AbortController();
		const startBarrier = pendingIdentityReset;
		const entry: ActiveUserSync = {
			epoch,
			controller,
			promise: Promise.resolve({ status: 'skipped' })
		};

		const promise = (async (): Promise<UserSyncResult> => {
			await startBarrier.catch(() => {});
			// The session may have changed while waiting for the previous identity's
			// cleanup; such a run must not even issue a request for the new session.
			if (epoch !== syncIdentity.epoch) return { status: 'skipped' };
			const identity = syncIdentity.capture();
			return withCrossTabLock('hedgehog:user-sync', () =>
				performUserDataSync(withRequestTimeout(fetchFn, 20_000, controller.signal), options, {
					identity,
					controller
				})
			);
		})()
			.then((result) => {
				if (epoch === syncIdentity.epoch) {
					if (result.status === 'error') {
						consecutiveSyncFailures += 1;
						nextSyncAttemptAt = Date.now() + syncCooldownMs(consecutiveSyncFailures);
						writeSharedSyncCooldown(nextSyncAttemptAt);
					} else if (result.status === 'synced' || result.status === 'not_modified') {
						consecutiveSyncFailures = 0;
						nextSyncAttemptAt = 0;
						writeSharedSyncCooldown(0);
					}
				}
				return result;
			})
			.finally(() => {
				if (epoch === syncIdentity.epoch) lastSyncFinishedAt = Date.now();
				if (activeUserSync === entry) activeUserSync = null;
			});

		entry.promise = promise;
		activeUserSync = entry;
		return promise;
	}
};

setBookDetailsSyncHandler((bookId) => syncService.syncBookDetails(bookId));
