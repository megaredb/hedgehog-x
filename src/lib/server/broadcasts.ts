import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	chapterAudioVersions,
	audioVersions,
	broadcastListeners,
	broadcastMessages,
	broadcastViews,
	broadcasts,
	books,
	chapters,
	volumes
} from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { getBroadcastIllustrations } from './broadcast-illustrations';
import {
	broadcastKind,
	broadcastPlaybackPosition,
	canJoinLive,
	canReplay,
	CHAT_EARLY_OPEN_MS,
	isBroadcastChatOpen,
	validateChatBody,
	validateChatBodyDetailed,
	allowedChatHosts,
	MAX_CHAT_LENGTH,
	CHAT_RATE_LIMIT,
	CHAT_RATE_WINDOW_MS,
	type BroadcastKind,
	type BroadcastState
} from '$lib/broadcasts/domain';
export {
	broadcastKind,
	broadcastPlaybackPosition,
	canJoinLive,
	canReplay,
	CHAT_EARLY_OPEN_MS,
	isBroadcastChatOpen,
	validateChatBody,
	validateChatBodyDetailed,
	allowedChatHosts,
	MAX_CHAT_LENGTH,
	CHAT_RATE_LIMIT,
	CHAT_RATE_WINDOW_MS,
	type BroadcastKind,
	type BroadcastState
};

export const ACTIVE_LISTENER_WINDOW_MS = 30_000;
const MAX_ACTIVE_BROADCAST_CACHE = 200;
const MAX_LISTENER_COUNT_CACHE = 500;
const VIEW_DEDUP_WINDOW_MS = 60_000;

const activeBroadcastCache = new Map<string, { value: BroadcastState; expiresAt: number }>();
const listenerCountCache = new Map<string, { value: number; expiresAt: number }>();

function setBoundedCache<T extends { expiresAt: number }>(
	cache: Map<string, T>,
	key: string,
	value: T,
	maxSize: number
): void {
	const now = Date.now();
	if (cache.size >= maxSize) {
		for (const [k, entry] of cache) {
			if (entry.expiresAt <= now) cache.delete(k);
		}
	}
	while (cache.size >= maxSize) {
		const oldestKey = cache.keys().next().value;
		if (oldestKey === undefined) break;
		cache.delete(oldestKey);
	}
	cache.set(key, value);
}

export function invalidateActiveBroadcastCache(id?: string): void {
	if (id) {
		activeBroadcastCache.delete(id);
	} else {
		activeBroadcastCache.clear();
	}
}

export async function loadBroadcastState(id: string): Promise<BroadcastState | null> {
	const [row] = await db
		.select({
			id: broadcasts.id,
			chapterId: broadcasts.chapterId,
			title: broadcasts.title,
			description: broadcasts.description,
			coverUrl: broadcasts.coverUrl,
			volumeCoverUrl: volumes.coverUrl,
			coverBlurhash: broadcasts.coverBlurhash,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
			saveRecording: broadcasts.saveRecording,
			publishAfterEnd: broadcasts.publishAfterEnd,
			chatEnabled: broadcasts.chatEnabled,
			publishedAt: broadcasts.publishedAt,
			versionId: broadcasts.versionId,
			versionTitle: audioVersions.label,
			versionAudioUrl: chapterAudioVersions.audioUrl,
			versionDurationSeconds: chapterAudioVersions.durationSeconds,
			hostUserId: broadcasts.hostUserId,
			hostName: user.name,
			playbackPositionSeconds: broadcasts.playbackPositionSeconds,
			playbackUpdatedAt: broadcasts.playbackUpdatedAt,
			playbackPlaying: broadcasts.playbackPlaying,
			activeIllustrationId: broadcasts.activeIllustrationId,
			chapterTitle: chapters.title,
			volumeTitle: volumes.title,
			volumeBlurhash: volumes.blurhash,
			bookTitle: books.title,
			audioUrl: chapters.audioUrl,
			durationSeconds: chapters.durationSeconds,
			volumeId: chapters.volumeId,
			bookId: volumes.bookId
		})
		.from(broadcasts)
		.innerJoin(chapters, eq(chapters.id, broadcasts.chapterId))
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.leftJoin(
			chapterAudioVersions,
			and(
				eq(chapterAudioVersions.chapterId, broadcasts.chapterId),
				eq(chapterAudioVersions.versionId, broadcasts.versionId)
			)
		)
		.leftJoin(audioVersions, eq(audioVersions.id, broadcasts.versionId))
		.leftJoin(user, eq(broadcasts.hostUserId, user.id))
		.where(eq(broadcasts.id, id))
		.limit(1);
	if (!row) return null;
	return {
		...row,
		audioUrl: row.versionAudioUrl ?? row.audioUrl,
		durationSeconds: row.versionDurationSeconds ?? row.durationSeconds,
		coverUrl: row.coverUrl || row.volumeCoverUrl || null
	} as BroadcastState;
}

/** Fast existence check used by the persistent player to drop deleted broadcasts. */
export async function broadcastExists(id: string): Promise<boolean> {
	if (!id) return false;
	const [row] = await db
		.select({ id: broadcasts.id })
		.from(broadcasts)
		.where(eq(broadcasts.id, id))
		.limit(1);
	return Boolean(row);
}

/** Lazily starts/ends a broadcast and publishes its chapter at start. */
export async function syncBroadcast(id: string, now = new Date()): Promise<BroadcastState | null> {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	let startedAt = state.startedAt;
	let endedAt = state.endedAt;
	let publishedAt = state.publishedAt;
	let playbackPositionSeconds = state.playbackPositionSeconds;
	let playbackUpdatedAt = state.playbackUpdatedAt;
	let playbackPlaying = state.playbackPlaying;
	let changed = false;

	if (!startedAt && now >= state.scheduledStartAt) {
		startedAt = state.hostUserId ? now : state.scheduledStartAt;
		if (state.hostUserId) {
			playbackPositionSeconds = 0;
			playbackUpdatedAt = now;
			playbackPlaying = true;
		}
		changed = true;
		await db.update(chapters).set({ published: true }).where(eq(chapters.id, state.chapterId));
	}
	if (startedAt && !endedAt) {
		if (state.hostUserId) {
			const position = broadcastPlaybackPosition(
				{ ...state, playbackPositionSeconds, playbackUpdatedAt, playbackPlaying },
				now
			);
			if (position !== null && position >= state.durationSeconds - 0.25) {
				endedAt = now;
				playbackPlaying = false;
				changed = true;
				if (state.saveRecording && state.publishAfterEnd && !publishedAt) publishedAt = endedAt;
				if (!state.saveRecording) {
					await db.delete(broadcastMessages).where(eq(broadcastMessages.broadcastId, id));
				}
			}
		} else {
			const expectedEnd = new Date(startedAt.getTime() + state.durationSeconds * 1000);
			if (now >= expectedEnd) {
				endedAt = expectedEnd;
				changed = true;
				if (state.saveRecording && state.publishAfterEnd && !publishedAt) publishedAt = endedAt;
				if (!state.saveRecording) {
					await db.delete(broadcastMessages).where(eq(broadcastMessages.broadcastId, id));
				}
			}
		}
	}
	if (changed) {
		await db
			.update(broadcasts)
			.set({
				startedAt,
				endedAt,
				publishedAt,
				playbackPositionSeconds,
				playbackUpdatedAt,
				playbackPlaying,
				updatedAt: new Date()
			})
			.where(eq(broadcasts.id, id));
		invalidateActiveBroadcastCache(id);
	}
	return {
		...state,
		startedAt,
		endedAt,
		publishedAt,
		playbackPositionSeconds,
		playbackUpdatedAt,
		playbackPlaying
	};
}

export async function markBroadcastStarted(id: string): Promise<BroadcastState | null> {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	if (!state.startedAt) {
		const startedAt = new Date();
		await db
			.update(broadcasts)
			.set(
				state.hostUserId
					? {
							startedAt,
							playbackPositionSeconds: 0,
							playbackUpdatedAt: startedAt,
							playbackPlaying: true,
							updatedAt: new Date()
						}
					: { startedAt, updatedAt: new Date() }
			)
			.where(eq(broadcasts.id, id));
		await db.update(chapters).set({ published: true }).where(eq(chapters.id, state.chapterId));
	}
	invalidateActiveBroadcastCache(id);
	return (await syncBroadcast(id)) ?? state;
}

export async function markBroadcastEnded(id: string): Promise<BroadcastState | null> {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	const endedAt = state.endedAt ?? new Date();
	const publishedAt =
		state.saveRecording && state.publishAfterEnd
			? (state.publishedAt ?? endedAt)
			: state.publishedAt;
	await db
		.update(broadcasts)
		.set({ endedAt, publishedAt, playbackPlaying: false, updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	if (!state.saveRecording) {
		await db.delete(broadcastMessages).where(eq(broadcastMessages.broadcastId, id));
	}
	invalidateActiveBroadcastCache(id);
	return (await syncBroadcast(id)) ?? state;
}

export async function publishBroadcast(id: string): Promise<void> {
	await db
		.update(broadcasts)
		.set({ publishedAt: new Date(), updatedAt: new Date() })
		.where(and(eq(broadcasts.id, id), eq(broadcasts.saveRecording, true)));
	invalidateActiveBroadcastCache(id);
}

export async function loadActiveBroadcast(now = new Date()): Promise<BroadcastState | null> {
	const rows = await db
		.select({ id: broadcasts.id })
		.from(broadcasts)
		.where(
			and(
				isNull(broadcasts.endedAt),
				gt(broadcasts.scheduledStartAt, new Date(now.getTime() - 12 * 60 * 60 * 1000))
			)
		)
		.orderBy(asc(broadcasts.scheduledStartAt))
		.limit(10);
	for (const row of rows) {
		const cached = activeBroadcastCache.get(row.id);
		if (cached && cached.expiresAt > Date.now()) {
			const cachedKind = broadcastKind(cached.value, now);
			if (cachedKind === 'live' || cachedKind === 'scheduled') return cached.value;
			activeBroadcastCache.delete(row.id);
		}
		const state = await syncBroadcast(row.id, now);
		if (!state) continue;
		const kind = broadcastKind(state, now);
		if (kind === 'live' || kind === 'scheduled') {
			setBoundedCache(
				activeBroadcastCache,
				row.id,
				{ value: state, expiresAt: Date.now() + 1200 },
				MAX_ACTIVE_BROADCAST_CACHE
			);
			return state;
		}
	}
	return null;
}

/** Host-only playback control for subscriber broadcasts. */
export async function setBroadcastPlayback(
	id: string,
	positionSeconds: number,
	playing: boolean
): Promise<BroadcastState | null> {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	const clamped = Math.max(
		0,
		Math.min(state.durationSeconds, Math.round(Number(positionSeconds) || 0))
	);
	await db
		.update(broadcasts)
		.set({
			playbackPositionSeconds: clamped,
			playbackUpdatedAt: new Date(),
			playbackPlaying: Boolean(playing),
			updatedAt: new Date()
		})
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only "show this illustration to everyone" control. */
export async function setBroadcastIllustration(
	id: string,
	illustrationId: string | null
): Promise<BroadcastState | null> {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	if (illustrationId) {
		const images = await getBroadcastIllustrations(state.id);
		if (!images.some((image) => image.id === illustrationId)) return null;
	}
	await db
		.update(broadcasts)
		.set({ activeIllustrationId: illustrationId, updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

export async function setBroadcastChatEnabled(
	id: string,
	enabled: boolean
): Promise<BroadcastState | null> {
	await db
		.update(broadcasts)
		.set({ chatEnabled: Boolean(enabled), updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host/admin moderation: remove a single chat message from the broadcast. */
export async function activeListenerCount(broadcastId: string, now = new Date()): Promise<number> {
	const cached = listenerCountCache.get(broadcastId);
	if (cached && cached.expiresAt > Date.now()) return cached.value;
	const since = new Date(now.getTime() - ACTIVE_LISTENER_WINDOW_MS);
	const [row] = await db
		.select({ value: sql<number>`count(*)` })
		.from(broadcastListeners)
		.where(
			and(
				eq(broadcastListeners.broadcastId, broadcastId),
				isNull(broadcastListeners.leftAt),
				gt(broadcastListeners.lastSeenAt, since)
			)
		);
	const value = Number(row?.value ?? 0);
	setBoundedCache(
		listenerCountCache,
		broadcastId,
		{ value, expiresAt: Date.now() + 1000 },
		MAX_LISTENER_COUNT_CACHE
	);
	return value;
}

export type BroadcastParticipant = { id: string; name: string; image: string | null };

export async function activeBroadcastParticipants(
	broadcastId: string,
	now = new Date()
): Promise<BroadcastParticipant[]> {
	const since = new Date(now.getTime() - ACTIVE_LISTENER_WINDOW_MS);
	return db
		.select({ id: user.id, name: user.name, image: user.image })
		.from(broadcastListeners)
		.innerJoin(user, eq(user.id, broadcastListeners.userId))
		.where(
			and(
				eq(broadcastListeners.broadcastId, broadcastId),
				isNull(broadcastListeners.leftAt),
				gt(broadcastListeners.lastSeenAt, since)
			)
		)
		.orderBy(asc(user.name))
		.limit(100);
}

export async function broadcastViewerParticipants(
	broadcastId: string
): Promise<BroadcastParticipant[]> {
	return db
		.select({ id: user.id, name: user.name, image: user.image })
		.from(broadcastViews)
		.innerJoin(user, eq(user.id, broadcastViews.userId))
		.where(eq(broadcastViews.broadcastId, broadcastId))
		.groupBy(user.id, user.name, user.image)
		.orderBy(asc(user.name))
		.limit(100);
}

export async function touchListener(
	broadcastId: string,
	userId: string,
	now = new Date()
): Promise<number> {
	await db
		.insert(broadcastListeners)
		.values({ broadcastId, userId, joinedAt: now, lastSeenAt: now, leftAt: null })
		.onConflictDoUpdate({
			target: [broadcastListeners.broadcastId, broadcastListeners.userId],
			set: { lastSeenAt: now, leftAt: null }
		});
	listenerCountCache.delete(broadcastId);
	return activeListenerCount(broadcastId, now);
}

export async function leaveListener(broadcastId: string, userId: string): Promise<void> {
	listenerCountCache.delete(broadcastId);
	await db
		.update(broadcastListeners)
		.set({ leftAt: new Date() })
		.where(
			and(eq(broadcastListeners.broadcastId, broadcastId), eq(broadcastListeners.userId, userId))
		);
}

export async function recordBroadcastView(
	broadcastId: string,
	userId: string,
	kind: 'live' | 'replay',
	now = new Date()
): Promise<void> {
	const since = new Date(now.getTime() - VIEW_DEDUP_WINDOW_MS);
	const [recent] = await db
		.select({ id: broadcastViews.id })
		.from(broadcastViews)
		.where(
			and(
				eq(broadcastViews.broadcastId, broadcastId),
				eq(broadcastViews.userId, userId),
				eq(broadcastViews.kind, kind),
				gt(broadcastViews.lastSeenAt, since)
			)
		)
		.orderBy(desc(broadcastViews.lastSeenAt))
		.limit(1);
	if (recent) {
		await db
			.update(broadcastViews)
			.set({ lastSeenAt: now })
			.where(eq(broadcastViews.id, recent.id));
		return;
	}
	await db
		.insert(broadcastViews)
		.values({ broadcastId, userId, kind, startedAt: now, lastSeenAt: now });
}

export async function touchBroadcastView(
	broadcastId: string,
	userId: string,
	kind: 'live' | 'replay'
): Promise<void> {
	await db
		.update(broadcastViews)
		.set({ lastSeenAt: new Date() })
		.where(
			and(
				eq(broadcastViews.broadcastId, broadcastId),
				eq(broadcastViews.userId, userId),
				eq(broadcastViews.kind, kind)
			)
		);
}

export async function broadcastViewerCount(broadcastId: string): Promise<number> {
	const [row] = await db
		.select({ value: sql<number>`count(distinct ${broadcastViews.userId})` })
		.from(broadcastViews)
		.where(eq(broadcastViews.broadcastId, broadcastId));
	return Number(row?.value ?? 0);
}

export { getBroadcastIllustrations, getChapterIllustrations } from './broadcast-illustrations';
export {
	canManageBroadcast,
	hasBroadcastAccess,
	hasBroadcastSubscription,
	isBroadcastHost
} from './broadcast-access';
export {
	loadBroadcastProgress,
	saveBroadcastProgress,
	type StoredBroadcastProgress
} from './broadcast-progress';

export {
	CHAT_PAGE_SIZE,
	addMessage,
	chatRateLimitMessage,
	deleteBroadcastMessage,
	listMessages,
	type AddMessageResult,
	type ChatMessage
} from './broadcast-chat';
