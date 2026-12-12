import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	audioVersions,
	broadcastMessages,
	broadcasts,
	books,
	chapterAudioVersions,
	chapters,
	volumes
} from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { sanitizeDisplayName } from '$lib/utils/display-name';
import {
	broadcastKind,
	broadcastPlaybackPosition,
	type BroadcastState
} from '$lib/broadcasts/domain';
import { setBoundedCache } from './broadcast-cache';

const MAX_ACTIVE_BROADCAST_CACHE = 200;
const activeBroadcastCache = new Map<string, { value: BroadcastState; expiresAt: number }>();

export function invalidateActiveBroadcastCache(id?: string): void {
	if (id) activeBroadcastCache.delete(id);
	else activeBroadcastCache.clear();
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
			chatSlowModeSeconds: broadcasts.chatSlowModeSeconds,
			pinnedMessageId: broadcasts.pinnedMessageId,
			publishedAt: broadcasts.publishedAt,
			versionId: broadcasts.versionId,
			versionTitle: audioVersions.label,
			versionAudioUrl: chapterAudioVersions.audioUrl,
			versionDurationSeconds: chapterAudioVersions.durationSeconds,
			hostUserId: broadcasts.hostUserId,
			hostName: user.name,
			hostCustomName: user.customName,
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
	const resolvedHostName = row.hostUserId
		? sanitizeDisplayName(row.hostCustomName?.trim() || row.hostName)
		: null;
	return {
		...row,
		hostName: resolvedHostName,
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
