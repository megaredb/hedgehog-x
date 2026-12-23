import Dexie, { type EntityTable } from 'dexie';
import { loadCachedSession } from '$lib/client/auth-storage';
import type { BroadcastChatMessage } from '$lib/broadcasts/domain';
import type {
	BroadcastReplayAudioFile,
	BroadcastReplaySnapshot
} from '$lib/broadcasts/replay-snapshot';

export interface OfflineBook {
	id: string;
	title: string;
	description?: string | null;
	coverUrl: string;
	blurhash?: string | null;
	themeColor?: string | null;
	status: string;
}
export interface OfflineVolume {
	id: string;
	bookId: string;
	volumeNumber: number | null;
	sortOrder?: number;
	displayLabel?: string | null;
	badgeLabel?: string | null;
	title: string;
	description?: string | null;
	coverUrl: string;
	blurhash?: string | null;
	status?: string | null;
	published?: boolean;
	likesCount: number;
}
export interface OfflineChapter {
	id: string;
	volumeId: string;
	chapterNumber: number;
	parentChapterId?: string | null;
	partOrder?: number | null;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
	telegramPostUrl?: string | null;
	likesCount: number;
}
export interface OfflineChapterAudioVersion {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
	chapterStart: number;
	chapterEnd: number;
}
export interface OfflineIllustration {
	id: string;
	volumeId: string;
	imageUrl: string;
	blurhash?: string | null;
	caption?: string | null;
	sortOrder: number;
}

export interface OfflineChapterMoment {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	timestampSeconds: number;
	illustrationId: string | null;
	sortOrder: number;
}

export interface OfflineProgress {
	chapterId: string;
	broadcastId?: string;
	broadcastLive?: boolean;
	broadcastTitle?: string;
	broadcastBookTitle?: string;
	broadcastVolumeTitle?: string;
	broadcastCoverUrl?: string;
	broadcastHref?: string;
	broadcastDurationSeconds?: number;
	/** Actual chapter ID when chapterId is a version-qualified local key. */
	baseChapterId?: string;
	versionId?: string;
	progressSeconds: number;
	isCompleted: boolean;
	updatedAt: number;
}
export interface OfflineVolumeLike {
	volumeId: string;
	createdAt: number;
}
export interface OfflineChapterLike {
	chapterId: string;
	baseChapterId?: string;
	versionId?: string;
	createdAt: number;
}
export interface OfflineBookmark {
	id: string;
	chapterId: string;
	broadcastId?: string | null;
	/** Playlist item of the broadcast; old bookmarks fall back to chapterId + versionId. */
	broadcastItemId?: string | null;
	broadcastLive?: boolean;
	broadcastTitle?: string;
	broadcastBookTitle?: string;
	broadcastVolumeTitle?: string;
	broadcastCoverUrl?: string;
	broadcastHref?: string;
	versionId?: string;
	timestampSeconds: number;
	endTimestampSeconds?: number | null;
	note: string;
	createdAt: number;
}

export type OfflineBroadcastChatMessage = BroadcastChatMessage<string>;

export interface OfflineBroadcastChat {
	broadcastId: string;
	chapterId: string;
	title: string;
	bookTitle?: string;
	volumeTitle?: string;
	coverUrl?: string | null;
	href: string;
	messages: OfflineBroadcastChatMessage[];
	savedAt: number;
}

export interface OfflineHistoryEntry {
	id: string;
	chapterId: string;
	versionId?: string;
	startedAt: number;
	endedAt: number;
	startPositionSeconds: number;
	endPositionSeconds: number;
	listenedSeconds: number;
	isCompleted: boolean;
	broadcastId?: string;
	broadcastLive?: boolean;
	broadcastTitle?: string;
	broadcastBookTitle?: string;
	broadcastVolumeTitle?: string;
	broadcastCoverUrl?: string;
	broadcastHref?: string;
	broadcastDurationSeconds?: number;
	broadcastItemId?: string;
	broadcastItemTitle?: string;
}

export interface OfflineMeta {
	key: string;
	userId: string | null;
	updatedAt: number;
}

export interface SyncItem {
	id?: number;
	action:
		| 'UPDATE_PROGRESS'
		| 'UPDATE_BROADCAST_PROGRESS'
		| 'LIKE_VOLUME'
		| 'UNLIKE_VOLUME'
		| 'LIKE_CHAPTER'
		| 'UNLIKE_CHAPTER'
		| 'ADD_BOOKMARK'
		| 'REMOVE_BOOKMARK'
		| 'LISTEN_SESSION'
		| 'UPSERT_HISTORY'
		| 'UPDATE_PREFERENCES';
	payload: unknown;
	timestamp: number;
	/** Owner of the mutation. null/undefined = guest; never send under another account. */
	ownerUserId?: string | null;
}

export interface OfflineDownload {
	chapterId: string;
	/** Legacy/absent means a regular chapter download. */
	kind?: 'chapter' | 'broadcast-replay';
	/** Published replay id for kind === 'broadcast-replay'. */
	broadcastId?: string;
	baseChapterId?: string;
	versionId?: string;
	title?: string;
	audioUrl?: string;
	durationSeconds?: number;
	volumeId?: string;
	status: 'queued' | 'downloading' | 'downloaded' | 'error';
	progress?: number;
	totalBytes?: number;
	downloadedBytes?: number;
	error?: string;
	createdAt?: number;
	/** Unique chapter/version audio files of a replay program. */
	audioFiles?: BroadcastReplayAudioFile[];
	completedAudioKeys?: string[];
	completedFiles?: number;
	totalFiles?: number;
	currentAudioKey?: string | null;
	/** Set when a confirmed server revision differs from the saved snapshot. */
	stale?: boolean;
	revision?: string;
	updatedAt?: number;
	completedAt?: number;
}

const db = new Dexie('HedgehogDB') as Dexie & {
	books: EntityTable<OfflineBook, 'id'>;
	volumes: EntityTable<OfflineVolume, 'id'>;
	chapters: EntityTable<OfflineChapter, 'id'>;
	chapterAudioVersions: EntityTable<OfflineChapterAudioVersion, 'id'>;
	illustrations: EntityTable<OfflineIllustration, 'id'>;
	chapterMoments: EntityTable<OfflineChapterMoment, 'id'>;

	progress: EntityTable<OfflineProgress, 'chapterId'>;
	history: EntityTable<OfflineHistoryEntry, 'id'>;
	volumeLikes: EntityTable<OfflineVolumeLike, 'volumeId'>;
	chapterLikes: EntityTable<OfflineChapterLike, 'chapterId'>;
	bookmarks: EntityTable<OfflineBookmark, 'id'>;
	meta: EntityTable<OfflineMeta, 'key'>;

	downloads: EntityTable<OfflineDownload, 'chapterId'>;
	broadcastChats: EntityTable<OfflineBroadcastChat, 'broadcastId'>;
	broadcastReplays: EntityTable<BroadcastReplaySnapshot, 'broadcastId'>;

	syncQueue: EntityTable<SyncItem, 'id'>;
};

db.version(1).stores({
	books: 'id',
	volumes: 'id, bookId',
	chapters: 'id, volumeId',
	illustrations: 'id, volumeId',

	progress: 'chapterId',
	volumeLikes: 'volumeId',
	chapterLikes: 'chapterId',
	bookmarks: 'id, chapterId',

	downloads: 'chapterId, status',

	syncQueue: '++id, action, timestamp'
});

// v2: local sync ownership. When upgrading an existing v1 database, infer the
// owner from the cached v1 auth session before new logins can overwrite it.
db.version(2)
	.stores({
		meta: 'key'
	})
	.upgrade(async (tx) => {
		const cached = loadCachedSession();
		if (cached?.user?.id) {
			await tx.table('meta').put({
				key: 'syncOwner',
				userId: cached.user.id,
				updatedAt: Date.now()
			});
		}
	});

// v3: every mutation records its owner. Legacy rows have no owner and are
// treated as guest data, never as the next logged-in account.
db.version(3).stores({
	syncQueue: '++id, action, timestamp, ownerUserId'
});

// v4: per-chapter audio versions (OLD VERSION tracks).
db.version(4).stores({
	chapterAudioVersions: 'id, chapterId, versionId'
});

// v5: downloaded broadcast chat history.
db.version(5).stores({
	broadcastChats: 'broadcastId, chapterId, savedAt'
});

// v6: broadcast replay progress must never share a key with chapter progress.
db.version(6).upgrade(async (tx) => {
	const table = tx.table('progress');
	const rows = await table.toArray();
	for (const row of rows) {
		if (!row.broadcastId || row.chapterId.startsWith('broadcast-progress:')) continue;
		const key = 'broadcast-progress:' + row.broadcastId;
		const existing = await table.get(key);
		if (!existing) await table.put({ ...row, chapterId: key });
		await table.delete(row.chapterId);
	}
});

// v7: per-session listening history log (separate from resume progress).
db.version(7).stores({
	history: 'id, chapterId, endedAt'
});

// v8: history lookups by chapter+version need a compound index.
db.version(8).stores({
	history: 'id, chapterId, versionId, endedAt, [chapterId+versionId]'
});

// v9: unified chapter moments (timecodes + illustration timings).
db.version(9).stores({
	chapterMoments: 'id, chapterId, versionId, [chapterId+versionId], illustrationId'
});

// v10: complete offline snapshots of published multi-chapter replays.
db.version(10).stores({
	broadcastReplays: 'broadcastId, savedAt, revision'
});

export { db };
