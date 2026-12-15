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
import { audioVersionKey, broadcastProgressKey, isBroadcastProgressKey } from '$lib/audio-version';
import { flushBookmarkQueue, reconcileBookmarkIds } from './bookmarkSync';
import { guestAdoption } from './guestAdoption.svelte';
import { historyService } from './historyService.svelte';
import { likeService } from './likeService';
import {
	applyRemotePreferences,
	collectLocalPreferencesSnapshot,
	flushPreferencesQueue
} from './preferencesSync';
import { progressSync } from './progressSync.svelte';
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

type ServerBookWithRelations = typeof import('$lib/server/db/schema').books.$inferSelect & {
	volumes: (ServerVolume & {
		chapters: ServerChapter[];
		illustrations: ServerIllustration[];
	})[];
	audioVersions?: ServerAudioVersion[];
	chapterAudioVersions?: ServerChapterAudioVersion[];
};

export type UserSyncResult =
	| { status: 'skipped' | 'unauthenticated' | 'offline' | 'error' }
	| { status: 'synced'; action: Exclude<SyncAction, 'skip'>; userId: string };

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
	| { kind: 'ok'; payload: UserSyncPayload; userId: string }
	| { kind: 'unauthenticated' }
	| { kind: 'error'; status: number };

async function fetchSyncSnapshot(fetchFn: typeof fetch): Promise<SnapshotResult> {
	const res = await fetchFn('/api/user/sync', { headers: { Accept: 'application/json' } });
	if (res.status === 401) return { kind: 'unauthenticated' };
	if (!res.ok) return { kind: 'error', status: res.status };
	const payload = (await res.json()) as UserSyncPayload;
	const userId = typeof payload.userId === 'string' ? payload.userId : '';
	if (!userId) return { kind: 'error', status: res.status };
	return { kind: 'ok', payload, userId };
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
		...preservedBroadcastHistory
	];

	const localBroadcastByKey = new Map(
		preservedBroadcastProgress.map((p) => [p.chapterId, p])
	);
	for (const remoteBp of payload.broadcastProgress ?? []) {
		const key = broadcastProgressKey(remoteBp.broadcastId);
		const localBp = localBroadcastByKey.get(key);
		const remoteUpdatedAt = remoteBp.updatedAt ?? 0;
		const localUpdatedAt = localBp?.updatedAt ?? 0;
		if (!localBp || remoteUpdatedAt >= localUpdatedAt) {
			localBroadcastByKey.set(key, {
				chapterId: key,
				baseChapterId: key,
				versionId: 'default',
				broadcastId: remoteBp.broadcastId,
				progressSeconds: remoteBp.positionSeconds,
				isCompleted: Boolean(remoteBp.isCompleted || localBp?.isCompleted),
				updatedAt: Math.max(remoteUpdatedAt, localUpdatedAt)
			});
		}
	}

	const hydratedProgress = [
		...(payload.listeningProgress ?? []).map((progress) => ({
			chapterId: audioVersionKey(progress.chapterId, progress.versionId ?? 'default'),
			baseChapterId: progress.chapterId,
			versionId: progress.versionId ?? 'default',
			progressSeconds: progress.progressSeconds,
			isCompleted: !!progress.isCompleted,
			updatedAt: progress.updatedAt ?? 0
		})),
		...localBroadcastByKey.values()
	];

	const hydratedBookmarks = (payload.bookmarks ?? []).map((bookmark) => {
		const existing = existingBookmarkMap.get(bookmark.id);
		return {
			id: bookmark.id,
			chapterId: bookmark.chapterId,
			broadcastId: bookmark.broadcastId ?? existing?.broadcastId ?? null,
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
	if (payload.preferences) {
		await applyRemotePreferences(payload.preferences).catch(() => {});
	}
}

async function flushPendingMutations(fetchFn: typeof fetch): Promise<void> {
	await Promise.allSettled([
		progressSync.flushImmediately(),
		progressSync.flushOfflineQueue(),
		historyService.flushHistoryQueue(fetchFn),
		likeService.syncLikesQueue(fetchFn),
		flushBookmarkQueue(fetchFn),
		flushPreferencesQueue(fetchFn)
	]);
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
	owner: SyncOwnerState;
	localCounts: LocalSyncCounts;
	pendingMutations: number;
};

type LoadSyncResult =
	{ kind: 'ok'; state: LoadedSyncState } | { kind: 'unauthenticated' } | { kind: 'error' };

async function readSyncCounts() {
	return Promise.all([getSyncOwner(), countLocalUserData(), countPendingUserMutations()]);
}

/**
 * Fetch an authoritative snapshot and flush queued mutations first when the
 * same account has pending work, so a replace cannot race the local queue.
 */
async function loadSyncState(fetchFn: typeof fetch): Promise<LoadSyncResult> {
	if (typeof navigator !== 'undefined' && navigator.onLine) {
		await progressSync.flushImmediately().catch(() => {});
	}
	const snapshot = await fetchSyncSnapshot(fetchFn);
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
	const userId = snapshot.userId;
	let [owner, localCounts, pendingMutations] = await readSyncCounts();

	if (owner?.userId === userId && pendingMutations > 0) {
		await flushPendingMutations(fetchFn);
		const refreshed = await fetchSyncSnapshot(fetchFn);
		if (refreshed.kind === 'unauthenticated') {
			await clearSessionLocalState();
			return { kind: 'unauthenticated' };
		}
		if (refreshed.kind === 'error') {
			log.warn('User data sync refresh failed with status ' + refreshed.status);
			return { kind: 'error' };
		}
		payload = refreshed.payload;
		[owner, localCounts, pendingMutations] = await readSyncCounts();
	}

	return { kind: 'ok', state: { payload, userId, owner, localCounts, pendingMutations } };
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
	}

	await hydrateUserSnapshot(payload, decision);
	await setSyncOwner(userId);
	// The queue may contain bookmark/history/preferences mutations created before login/offline.
	await Promise.allSettled([
		flushBookmarkQueue(fetchFn),
		historyService.flushHistoryQueue(fetchFn),
		flushPreferencesQueue(fetchFn)
	]);
	return decision;
}

async function performUserDataSync(fetchFn: typeof fetch): Promise<UserSyncResult> {
	try {
		const loaded = await loadSyncState(fetchFn);
		if (loaded.kind === 'unauthenticated') return { status: 'unauthenticated' };
		if (loaded.kind === 'error') return { status: 'error' };

		const decision = await decideAndApply(loaded.state, fetchFn);
		if (!decision) return { status: 'error' };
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
			if (nextEtag && typeof localStorage !== 'undefined') localStorage.setItem(etagKey, nextEtag);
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

			const existingVolumes = await db.volumes.where('bookId').equals(bookId).toArray();
			const allVolumeIds = Array.from(
				new Set([...existingVolumes.map((v) => v.id), ...offlineVolumes.map((v) => v.id)])
			);

			await Promise.all([
				hydrate('books', offlineBook),
				hydrate('volumes', offlineVolumes, { index: 'bookId', values: [bookId] }),
				hydrate('chapters', offlineChapters, { index: 'volumeId', values: allVolumeIds }),
				hydrate('chapterAudioVersions', offlineChapterVersions, {
					index: 'chapterId',
					values: offlineChapters.map((chapter) => chapter.id)
				}),
				hydrate('illustrations', offlineIllustrations, { index: 'volumeId', values: allVolumeIds })
			]);

			log.info(`Book ${bookId} synchronized successfully.`);
		} catch (e) {
			log.info(`Offline: Reading book data for ${bookId} from Dexie.`, e);
		}
	},

	/**
	 * Synchronizes user data (likes, progress, bookmarks).
	 * Serialized: rapid navigations must not race ownership/purge decisions.
	 */
	async syncUserData(fetchFn: typeof fetch = fetch): Promise<UserSyncResult> {
		if (!browser) return { status: 'skipped' };
		if (activeUserSync) return activeUserSync;

		const now = Date.now();
		const sharedCooldown = readSharedSyncCooldown(now);
		if (nextSyncAttemptAt > now || sharedCooldown > now) {
			return { status: 'skipped' };
		}
		if (now - lastSyncFinishedAt < SYNC_DEDUP_MS) {
			return { status: 'skipped' };
		}

		activeUserSync = performUserDataSync(withRequestTimeout(fetchFn))
			.then((result) => {
				if (result.status === 'error') {
					consecutiveSyncFailures += 1;
					nextSyncAttemptAt = Date.now() + syncCooldownMs(consecutiveSyncFailures);
					writeSharedSyncCooldown(nextSyncAttemptAt);
				} else if (result.status === 'synced') {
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
