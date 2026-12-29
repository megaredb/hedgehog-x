import { and, asc, eq, gt, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	audioVersions,
	broadcastItems,
	broadcastMessages,
	broadcastTimelineSegments,
	broadcasts,
	books,
	chapterAudioVersions,
	chapters,
	volumes
} from '$lib/server/db';
import { user } from '$lib/server/db';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';
import { sanitizeDisplayName } from '$lib/shared/lib/utils';
import {
	advanceHostPlayback,
	broadcastKind,
	broadcastPlaybackPosition,
	broadcastProgramTime,
	buildBroadcastSequentialTimeline,
	getBroadcastProgramDuration,
	normalizeBroadcastPlaybackRate,
	resolveBroadcastAutoStart,
	resolveOfficialBroadcastPosition,
	sortBroadcastPlaylist,
	sumBroadcastDurations,
	type BroadcastPlaylistItem,
	type BroadcastState,
	type BroadcastTimelineSegment
} from '$lib/entities/broadcast';
import { setBoundedCache } from '$lib/server/broadcast-cache';
import { createLogger } from '$lib/shared/lib/logger';

const log = createLogger('BroadcastState');
const MAX_ACTIVE_BROADCAST_CACHE = 200;
const activeBroadcastCache = new Map<string, { value: BroadcastState; expiresAt: number }>();

type BroadcastStartedNotification = {
	broadcastId: string;
	title: string;
	hostUserId: string | null;
	hostName: string | null;
	description: string | null;
	coverUrl: string | null;
};

/** Loaded lazily so broadcast state can be imported without the notification/env graph. */
async function notifyBroadcastStartedQuietly(input: BroadcastStartedNotification): Promise<void> {
	try {
		const { notifyBroadcastStarted } = await import('$lib/server/notifications');
		await notifyBroadcastStarted(input);
	} catch (error) {
		log.warn('Broadcast start notification failed', error);
	}
}

/** Executor shared by the root Drizzle client and a transaction handle. */
export type BroadcastExecutor = Pick<typeof db, 'select' | 'insert' | 'update' | 'delete'>;

export function invalidateActiveBroadcastCache(id?: string): void {
	if (id) activeBroadcastCache.delete(id);
	else activeBroadcastCache.clear();
}

export async function loadBroadcastState(
	id: string,
	executor: BroadcastExecutor = db
): Promise<BroadcastState | null> {
	const [row] = await executor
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
			cancelledAt: broadcasts.cancelledAt,
			saveRecording: broadcasts.saveRecording,
			publishAfterEnd: broadcasts.publishAfterEnd,
			chatEnabled: broadcasts.chatEnabled,
			autoStart: broadcasts.autoStart,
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
			playbackRate: broadcasts.playbackRate,
			activeIllustrationId: broadcasts.activeIllustrationId,
			currentItemId: broadcasts.currentItemId,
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
	const [itemRows, segmentRows] = await Promise.all([
		executor
			.select()
			.from(broadcastItems)
			.where(eq(broadcastItems.broadcastId, id))
			.orderBy(asc(broadcastItems.position), asc(broadcastItems.createdAt), asc(broadcastItems.id)),
		executor
			.select()
			.from(broadcastTimelineSegments)
			.where(eq(broadcastTimelineSegments.broadcastId, id))
			.orderBy(
				asc(broadcastTimelineSegments.programStartSeconds),
				asc(broadcastTimelineSegments.createdAt),
				asc(broadcastTimelineSegments.id)
			)
	]);
	const playlistBase: BroadcastPlaylistItem[] = sortBroadcastPlaylist(itemRows);
	const playlistVolumeIds = [...new Set(playlistBase.map((item) => item.volumeId).filter(Boolean))];
	const [playlistVolumeRows, playlistChapterRows] =
		playlistVolumeIds.length > 0
			? await Promise.all([
					executor
						.select({ id: volumes.id, coverUrl: volumes.coverUrl })
						.from(volumes)
						.where(inArray(volumes.id, playlistVolumeIds)),
					executor
						.select({ volumeId: chapters.volumeId, durationSeconds: chapters.durationSeconds })
						.from(chapters)
						.where(inArray(chapters.volumeId, playlistVolumeIds))
				])
			: [[], []];
	const volumeCoverById = new Map(playlistVolumeRows.map((row) => [row.id, row.coverUrl]));
	const volumeDurationById = new Map<string, number>();
	for (const chapter of playlistChapterRows) {
		volumeDurationById.set(
			chapter.volumeId,
			(volumeDurationById.get(chapter.volumeId) ?? 0) + Math.max(0, chapter.durationSeconds ?? 0)
		);
	}
	const playlist = playlistBase.map((item) => ({
		...item,
		volumeCoverUrl: volumeCoverById.get(item.volumeId) ?? null,
		volumeDurationSeconds: volumeDurationById.get(item.volumeId) ?? 0
	}));
	const segments: BroadcastTimelineSegment[] = segmentRows;
	const currentItem = playlist.find((item) => item.id === row.currentItemId) ?? playlist[0] ?? null;
	let versionTitle = row.versionTitle;
	if (currentItem && currentItem.versionId !== row.versionId) {
		const [version] = await executor
			.select({ label: audioVersions.label })
			.from(audioVersions)
			.where(eq(audioVersions.id, currentItem.versionId))
			.limit(1);
		versionTitle = version?.label ?? null;
	}
	const fallbackAudioUrl = row.versionAudioUrl ?? row.audioUrl;
	const fallbackDurationSeconds = row.versionDurationSeconds ?? row.durationSeconds;
	const resolvedHostName = row.hostUserId
		? sanitizeDisplayName(row.hostCustomName?.trim() || row.hostName)
		: null;
	return {
		id: row.id,
		items: playlist,
		currentItemId: currentItem?.id ?? row.currentItemId ?? null,
		programDurationSeconds:
			playlist.length > 0 ? sumBroadcastDurations(playlist) : fallbackDurationSeconds,
		segments,
		chapterId: currentItem?.chapterId ?? row.chapterId,
		title: row.title,
		description: row.description,
		coverUrl: row.coverUrl || row.volumeCoverUrl || null,
		coverBlurhash: row.coverBlurhash,
		volumeBlurhash: row.volumeBlurhash,
		scheduledStartAt: row.scheduledStartAt,
		startedAt: row.startedAt,
		endedAt: row.endedAt,
		cancelledAt: row.cancelledAt ?? null,
		saveRecording: row.saveRecording,
		publishAfterEnd: row.publishAfterEnd,
		chatEnabled: row.chatEnabled,
		autoStart: row.autoStart,
		chatSlowModeSeconds: row.chatSlowModeSeconds,
		pinnedMessageId: row.pinnedMessageId,
		publishedAt: row.publishedAt,
		hostUserId: row.hostUserId,
		hostName: resolvedHostName,
		playbackPositionSeconds: row.playbackPositionSeconds,
		playbackUpdatedAt: row.playbackUpdatedAt,
		playbackPlaying: row.playbackPlaying,
		playbackRate: normalizeBroadcastPlaybackRate(row.playbackRate),
		activeIllustrationId: row.activeIllustrationId,
		versionId: currentItem?.versionId ?? row.versionId,
		versionTitle,
		chapterTitle: currentItem?.title ?? row.chapterTitle,
		volumeTitle: currentItem?.volumeTitle ?? row.volumeTitle,
		bookTitle: currentItem?.bookTitle ?? row.bookTitle,
		audioUrl: currentItem?.audioUrl ?? fallbackAudioUrl,
		durationSeconds: currentItem?.durationSeconds ?? fallbackDurationSeconds,
		volumeId: currentItem?.volumeId ?? row.volumeId,
		bookId: currentItem?.bookId ?? row.bookId
	};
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

async function publishChaptersAtBroadcastStart(
	playlist: BroadcastPlaylistItem[],
	fallbackChapterId: string,
	executor: BroadcastExecutor = db
): Promise<void> {
	const chapterIds = [
		...new Set(playlist.length > 0 ? playlist.map((item) => item.chapterId) : [fallbackChapterId])
	].filter(Boolean);
	if (chapterIds.length === 0) return;
	await executor.update(chapters).set({ published: true }).where(inArray(chapters.id, chapterIds));
}

async function reconcileOfficialTimelineSegments(
	broadcastId: string,
	playlist: BroadcastPlaylistItem[],
	segments: BroadcastTimelineSegment[],
	activeIndex: number | null,
	executor: BroadcastExecutor = db
): Promise<boolean> {
	const sorted = sortBroadcastPlaylist(playlist);
	const slots = buildBroadcastSequentialTimeline(sorted);
	const existing = [...segments];
	let touched = false;

	// Only an open segment may be closed; all other segments stay immutable.
	for (const segment of existing) {
		if (segment.programEndSeconds !== null) continue;
		const index = sorted.findIndex((item) => item.id === segment.itemId);
		if (index < 0) continue;
		if (activeIndex !== null && index === activeIndex) continue;
		const slot = slots[index];
		const programEndSeconds = Math.floor(slot.programEndSeconds);
		await executor
			.update(broadcastTimelineSegments)
			.set({ programEndSeconds, audioEndSeconds: slot.audioEndSeconds })
			.where(eq(broadcastTimelineSegments.id, segment.id));
		segment.programEndSeconds = programEndSeconds;
		segment.audioEndSeconds = slot.audioEndSeconds;
		touched = true;
	}

	const closedCount = activeIndex === null ? sorted.length : activeIndex;
	for (let index = 0; index < closedCount; index += 1) {
		const slot = slots[index];
		const exists = existing.some(
			(segment) => segment.itemId === slot.item.id && segment.programEndSeconds !== null
		);
		if (exists) continue;
		const [inserted] = await executor
			.insert(broadcastTimelineSegments)
			.values({
				broadcastId,
				itemId: slot.item.id,
				programStartSeconds: Math.floor(slot.programStartSeconds),
				programEndSeconds: Math.floor(slot.programEndSeconds),
				audioStartSeconds: 0,
				audioEndSeconds: slot.audioEndSeconds,
				playbackRate: 1
			})
			.returning();
		if (inserted) existing.push(inserted);
		touched = true;
	}

	if (activeIndex !== null) {
		const slot = slots[activeIndex];
		const exists = existing.some(
			(segment) => segment.itemId === slot.item.id && segment.programEndSeconds === null
		);
		if (!exists) {
			const inserted = await executor
				.insert(broadcastTimelineSegments)
				.values({
					broadcastId,
					itemId: slot.item.id,
					programStartSeconds: Math.floor(slot.programStartSeconds),
					audioStartSeconds: 0,
					playbackRate: 1
				})
				.onConflictDoNothing()
				.returning();
			if (inserted.length > 0) {
				existing.push(inserted[0]);
				touched = true;
			}
		}
	}
	return touched;
}

async function ensureHostOpenSegment(
	broadcastId: string,
	segments: BroadcastTimelineSegment[],
	item: BroadcastPlaylistItem,
	startedAt: Date,
	playbackPositionSeconds: number | null,
	playbackUpdatedAt: Date | null,
	now: Date,
	playbackRate: number,
	executor: BroadcastExecutor = db
): Promise<boolean> {
	if (segments.some((segment) => segment.programEndSeconds === null)) return false;
	const updatedAt = playbackUpdatedAt ?? now;
	const programStartSeconds = Math.max(
		0,
		Math.floor((updatedAt.getTime() - startedAt.getTime()) / 1000)
	);
	const maxDuration =
		Number.isFinite(item.durationSeconds) && item.durationSeconds > 0 ? item.durationSeconds : 0;
	const audioStartSeconds = Math.max(0, Math.min(maxDuration, playbackPositionSeconds ?? 0));
	// The partial unique index on open segments turns a concurrent duplicate insert into a
	// no-op instead of a second open segment for the same broadcast.
	const inserted = await executor
		.insert(broadcastTimelineSegments)
		.values({
			broadcastId,
			itemId: item.id,
			programStartSeconds,
			audioStartSeconds,
			playbackRate
		})
		.onConflictDoNothing()
		.returning({ id: broadcastTimelineSegments.id });
	return inserted.length > 0;
}

/** Lazily starts/ends a broadcast and publishes its chapter(s) at start. */
export async function syncBroadcast(id: string, now = new Date()): Promise<BroadcastState | null> {
	const outcome = await db.transaction(async (tx) => {
		// Serialize lazy state transitions per broadcast. Concurrent syncs wait on this row lock
		// and observe the committed state instead of inserting duplicate segments or timestamps.
		const [locked] = await tx
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.for('update')
			.limit(1);
		if (!locked) return null;
		const state = await loadBroadcastState(id, tx);
		if (!state) return null;
		if (state.cancelledAt) return { changed: false as const, state };
		if (!state.startedAt && !state.endedAt && state.hostUserId) {
			const [host] = await tx
				.select({ role: user.role })
				.from(user)
				.where(eq(user.id, state.hostUserId))
				.limit(1);
			if (!host || !(await canCreateCommunityBroadcast(state.hostUserId, host.role))) {
				await tx
					.update(broadcasts)
					.set({ cancelledAt: now, updatedAt: now })
					.where(and(eq(broadcasts.id, id), isNull(broadcasts.cancelledAt)));
				const cancelled = await loadBroadcastState(id, tx);
				return { changed: false as const, state: cancelled ?? { ...state, cancelledAt: now } };
			}
		}
		const wasStarted = Boolean(state.startedAt);
		const playlist = state.items;
		let startedAt = state.startedAt;
		let endedAt = state.endedAt;
		let publishedAt = state.publishedAt;
		let currentItemId = state.currentItemId;
		let playbackPositionSeconds = state.playbackPositionSeconds;
		let playbackUpdatedAt = state.playbackUpdatedAt;
		let playbackPlaying = state.playbackPlaying;
		const playbackRate = normalizeBroadcastPlaybackRate(state.playbackRate);
		let changed = false;

		if (!startedAt && !endedAt) {
			const autoStart = resolveBroadcastAutoStart({ ...state, startedAt, endedAt }, now);
			if (autoStart) {
				startedAt = autoStart.startedAt;
				if (playlist.length > 0) currentItemId = playlist[0].id;
				if (autoStart.hostPlayback) {
					playbackPositionSeconds = autoStart.hostPlayback.playbackPositionSeconds;
					playbackUpdatedAt = autoStart.hostPlayback.playbackUpdatedAt;
					playbackPlaying = autoStart.hostPlayback.playbackPlaying;
				}
				changed = true;
				await publishChaptersAtBroadcastStart(playlist, state.chapterId, tx);
			}
		}

		if (startedAt && !endedAt) {
			if (state.hostUserId) {
				if (playlist.length > 0) {
					const currentItem = playlist.find((item) => item.id === currentItemId) ?? playlist[0];
					if (currentItemId !== currentItem.id) {
						currentItemId = currentItem.id;
						changed = true;
					}
					if (playbackPlaying) {
						if (!playbackUpdatedAt) {
							playbackUpdatedAt = now;
							changed = true;
						}
						const opened = await ensureHostOpenSegment(
							id,
							state.segments,
							currentItem,
							startedAt,
							playbackPositionSeconds,
							playbackUpdatedAt,
							now,
							playbackRate,
							tx
						);
						if (opened) changed = true;
					}
					const advance = advanceHostPlayback(
						playlist,
						{
							startedAt,
							currentItemId,
							playbackPositionSeconds,
							playbackUpdatedAt,
							playbackPlaying,
							playbackRate
						},
						now
					);
					if (advance.changed) {
						for (const transition of advance.transitions) {
							await tx
								.update(broadcastTimelineSegments)
								.set({
									programEndSeconds: transition.programSeconds,
									audioEndSeconds: transition.audioEndSeconds
								})
								.where(
									and(
										eq(broadcastTimelineSegments.broadcastId, id),
										isNull(broadcastTimelineSegments.programEndSeconds)
									)
								);
							if (transition.toItemId) {
								await tx
									.insert(broadcastTimelineSegments)
									.values({
										broadcastId: id,
										itemId: transition.toItemId,
										programStartSeconds: transition.programSeconds,
										audioStartSeconds: transition.audioStartSeconds,
										playbackRate: transition.playbackRate
									})
									.onConflictDoNothing();
							}
						}
						currentItemId = advance.currentItemId ?? currentItemId;
						playbackPositionSeconds = advance.playbackPositionSeconds;
						playbackUpdatedAt = advance.playbackUpdatedAt;
						playbackPlaying = advance.playbackPlaying;
						changed = true;
					}
				}
				// Community-hosted broadcasts never auto-end: the last boundary pauses at the end,
				// and only markBroadcastEnded (manual end) sets endedAt.
			} else {
				const totalDuration =
					playlist.length > 0
						? sumBroadcastDurations(playlist)
						: getBroadcastProgramDuration(state);
				const expectedEndMs = startedAt.getTime() + Math.max(0, totalDuration) * 1000;
				if (now.getTime() >= expectedEndMs) {
					if (playlist.length > 0) {
						await reconcileOfficialTimelineSegments(id, playlist, state.segments, null, tx);
						currentItemId = playlist[playlist.length - 1]?.id ?? currentItemId;
					}
					endedAt = new Date(expectedEndMs);
					changed = true;
					if (state.saveRecording && state.publishAfterEnd && !publishedAt) publishedAt = endedAt;
					if (!state.saveRecording) {
						await tx.delete(broadcastMessages).where(eq(broadcastMessages.broadcastId, id));
					}
				} else if (playlist.length > 0) {
					const programSeconds = Math.max(
						0,
						Math.floor((now.getTime() - startedAt.getTime()) / 1000)
					);
					const position = resolveOfficialBroadcastPosition(playlist, programSeconds);
					if (position) {
						const touched = await reconcileOfficialTimelineSegments(
							id,
							playlist,
							state.segments,
							position.itemIndex,
							tx
						);
						if (touched) changed = true;
						if (currentItemId !== position.itemId) {
							currentItemId = position.itemId;
							changed = true;
						}
					}
				}
			}
		}

		if (!changed) return { changed: false as const, state };
		await tx
			.update(broadcasts)
			.set({
				startedAt,
				endedAt,
				publishedAt,
				currentItemId,
				playbackPositionSeconds,
				playbackUpdatedAt,
				playbackPlaying,
				playbackRate,
				updatedAt: now
			})
			.where(eq(broadcasts.id, id));
		const refreshed = await loadBroadcastState(id, tx);
		return {
			changed: true as const,
			state,
			wasStarted,
			startedAt,
			endedAt,
			publishedAt,
			currentItemId,
			playbackPositionSeconds,
			playbackUpdatedAt,
			playbackPlaying,
			refreshed
		};
	});
	if (!outcome) return null;
	if (!outcome.changed) return outcome.state;
	invalidateActiveBroadcastCache(id);
	const refreshed = outcome.refreshed;
	if (refreshed) {
		if (!outcome.wasStarted && outcome.startedAt) {
			await notifyBroadcastStartedQuietly({
				broadcastId: refreshed.id,
				title: refreshed.title,
				hostUserId: refreshed.hostUserId,
				hostName: refreshed.hostName,
				description: refreshed.description,
				coverUrl: refreshed.coverUrl
			});
		}
		return refreshed;
	}
	return {
		...outcome.state,
		startedAt: outcome.startedAt,
		endedAt: outcome.endedAt,
		publishedAt: outcome.publishedAt,
		currentItemId: outcome.currentItemId,
		playbackPositionSeconds: outcome.playbackPositionSeconds,
		playbackUpdatedAt: outcome.playbackUpdatedAt,
		playbackPlaying: outcome.playbackPlaying
	};
}

export async function markBroadcastStarted(
	id: string,
	now = new Date()
): Promise<BroadcastState | null> {
	const started = await db.transaction(async (tx) => {
		const [locked] = await tx
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.for('update')
			.limit(1);
		if (!locked) return { exists: false as const, startedNow: false as const };
		const state = await loadBroadcastState(id, tx);
		if (!state) return { exists: false as const, startedNow: false as const };
		if (state.startedAt) return { exists: true as const, startedNow: false as const, state };
		const startedAt = now;
		const firstItemId = state.items[0]?.id ?? state.currentItemId;
		// Conditional UPDATE ... RETURNING keeps the first start timestamp when two requests race.
		const [updated] = await tx
			.update(broadcasts)
			.set(
				state.hostUserId
					? {
							startedAt,
							currentItemId: firstItemId,
							playbackPositionSeconds: 0,
							playbackUpdatedAt: startedAt,
							playbackPlaying: true,
							updatedAt: now
						}
					: { startedAt, currentItemId: firstItemId, updatedAt: now }
			)
			.where(and(eq(broadcasts.id, id), isNull(broadcasts.startedAt)))
			.returning({ id: broadcasts.id });
		if (!updated) return { exists: true as const, startedNow: false as const, state };
		await publishChaptersAtBroadcastStart(state.items, state.chapterId, tx);
		return { exists: true as const, startedNow: true as const, state };
	});
	if (!started.exists) return null;
	invalidateActiveBroadcastCache(id);
	const synced = (await syncBroadcast(id, now)) ?? started.state;
	if (started.startedNow && synced.startedAt) {
		await notifyBroadcastStartedQuietly({
			broadcastId: synced.id,
			title: synced.title,
			hostUserId: synced.hostUserId,
			hostName: synced.hostName,
			description: synced.description,
			coverUrl: synced.coverUrl
		});
	}
	return synced;
}

export interface BroadcastSegmentCloseTiming {
	programSeconds: number;
	audioEndSeconds: number;
}

/**
 * Program/audio position where the currently open timeline segment ends.
 * Host broadcasts follow the host cursor; official ones follow the sequential
 * playlist position at `endedAt`.
 */
export function resolveBroadcastSegmentClose(
	state: BroadcastState,
	endedAt: Date
): BroadcastSegmentCloseTiming {
	const programSeconds = broadcastProgramTime(state.startedAt, endedAt) ?? 0;
	let audioEndSeconds: number;
	if (state.hostUserId) {
		const position =
			broadcastPlaybackPosition(state, endedAt) ?? state.playbackPositionSeconds ?? 0;
		audioEndSeconds = Math.max(0, Math.min(state.durationSeconds, position));
	} else if (state.items.length > 0) {
		const position = resolveOfficialBroadcastPosition(state.items, programSeconds);
		audioEndSeconds = position ? position.audioPositionSeconds : state.durationSeconds;
	} else {
		audioEndSeconds = Math.min(state.durationSeconds, programSeconds);
	}
	return { programSeconds, audioEndSeconds };
}

/**
 * Single transactional close-open-segment operation shared by broadcast end and
 * host playback controls. It closes the open segment (at most one thanks to the
 * partial unique index) using the caller's executor, then returns the timing.
 */
export async function closeOpenBroadcastSegment(
	state: BroadcastState,
	endedAt: Date,
	executor: BroadcastExecutor = db
): Promise<BroadcastSegmentCloseTiming> {
	const timing = resolveBroadcastSegmentClose(state, endedAt);
	if (!state.startedAt) return timing;
	if (!state.segments.some((segment) => segment.programEndSeconds === null)) return timing;
	await executor
		.update(broadcastTimelineSegments)
		.set({ programEndSeconds: timing.programSeconds, audioEndSeconds: timing.audioEndSeconds })
		.where(
			and(
				eq(broadcastTimelineSegments.broadcastId, state.id),
				isNull(broadcastTimelineSegments.programEndSeconds)
			)
		);
	return timing;
}

export async function markBroadcastEnded(
	id: string,
	now = new Date()
): Promise<BroadcastState | null> {
	await syncBroadcast(id, now);
	const outcome = await db.transaction(async (tx) => {
		const [locked] = await tx
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.for('update')
			.limit(1);
		if (!locked) return null;
		const state = await loadBroadcastState(id, tx);
		if (!state) return null;
		const endedAt = state.endedAt ?? now;
		const publishedAt =
			state.saveRecording && state.publishAfterEnd
				? (state.publishedAt ?? endedAt)
				: state.publishedAt;
		await closeOpenBroadcastSegment(state, endedAt, tx);
		await tx
			.update(broadcasts)
			.set({ endedAt, publishedAt, playbackPlaying: false, updatedAt: new Date() })
			.where(eq(broadcasts.id, id));
		if (!state.saveRecording) {
			await tx.delete(broadcastMessages).where(eq(broadcastMessages.broadcastId, id));
		}
		return { state, endedAt, publishedAt };
	});
	if (!outcome) return null;
	invalidateActiveBroadcastCache(id);
	const refreshed = await loadBroadcastState(id);
	return (
		refreshed ?? {
			...outcome.state,
			endedAt: outcome.endedAt,
			publishedAt: outcome.publishedAt,
			playbackPlaying: false
		}
	);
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
				or(
					isNotNull(broadcasts.startedAt),
					gt(broadcasts.scheduledStartAt, new Date(now.getTime() - 12 * 60 * 60 * 1000))
				)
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
