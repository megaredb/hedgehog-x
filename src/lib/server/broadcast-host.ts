import { and, eq, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	books,
	broadcastItems,
	broadcastTimelineSegments,
	broadcasts,
	chapters,
	volumes
} from '$lib/server/db';
import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
import { resolveBroadcastProgramOrder } from '$lib/entities/broadcast';
import { getBroadcastIllustrations } from '$lib/server/broadcast-illustrations';
import {
	broadcastPlaybackPosition,
	normalizeBroadcastPlaybackRate,
	normalizeSlowModeSeconds,
	sortBroadcastPlaylist,
	type BroadcastPlaylistItem,
	type BroadcastState,
	type ChatSlowModeSeconds
} from '$lib/entities/broadcast';
import {
	closeOpenBroadcastSegment,
	invalidateActiveBroadcastCache,
	loadBroadcastState,
	syncBroadcast
} from '$lib/server/broadcast-state';

interface HostPlaybackUndoSnapshot {
	previousCurrentItemId: string | null;
	previousPlaybackPositionSeconds: number | null;
	previousPlaybackPlaying: boolean;
	previousPlaybackUpdatedAt: Date | null;
	previousOpenSegmentIds: string[];
	insertedSegmentId: string | null;
	createdAt: number;
}

/** Latest successful host seek/switch per broadcast, for the 6-second undo window. */
const hostPlaybackUndo = new Map<string, HostPlaybackUndoSnapshot>();
const HOST_PLAYBACK_UNDO_TTL_MS = 60_000;

function rememberHostPlaybackUndo(id: string, snapshot: HostPlaybackUndoSnapshot): void {
	if (hostPlaybackUndo.size >= 500 && !hostPlaybackUndo.has(id)) {
		const oldest = hostPlaybackUndo.keys().next().value;
		if (oldest !== undefined) hostPlaybackUndo.delete(oldest);
	}
	hostPlaybackUndo.set(id, snapshot);
}

export async function setBroadcastSlowMode(id: string, seconds: ChatSlowModeSeconds | number) {
	const normalized = normalizeSlowModeSeconds(seconds);
	await db
		.update(broadcasts)
		.set({ chatSlowModeSeconds: normalized, updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

function clampHostPlaybackPosition(positionSeconds: number, durationSeconds: number): number {
	const maxDuration =
		Number.isFinite(durationSeconds) && durationSeconds > 0 ? Math.floor(durationSeconds) : 0;
	const rounded = Math.round(Number(positionSeconds) || 0);
	return Math.max(0, Math.min(maxDuration, rounded));
}

/**
 * Applies a host-initiated move of the playback cursor. The currently open timeline
 * segment is closed at `now`, then a new open segment starts for the new cursor when playing.
 */
async function applyHostPlaybackChange(
	state: BroadcastState,
	now: Date,
	item: BroadcastPlaylistItem,
	positionSeconds: number,
	playing: boolean
): Promise<BroadcastState | null> {
	const clamped = clampHostPlaybackPosition(positionSeconds, item.durationSeconds);
	let undoSnapshot: HostPlaybackUndoSnapshot | null = null;
	const updated = await db.transaction(async (tx) => {
		const [locked] = await tx
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(eq(broadcasts.id, state.id))
			.for('update')
			.limit(1);
		if (!locked) return false;
		const current = (await loadBroadcastState(state.id, tx)) ?? state;
		if (current.startedAt && !current.endedAt) {
			const previousOpenSegmentIds = current.segments
				.filter((segment) => segment.programEndSeconds === null)
				.map((segment) => segment.id);
			const { programSeconds } = await closeOpenBroadcastSegment(current, now, tx);
			let insertedSegmentId: string | null = null;
			if (playing) {
				const inserted = await tx
					.insert(broadcastTimelineSegments)
					.values({
						broadcastId: state.id,
						itemId: item.id,
						programStartSeconds: programSeconds,
						audioStartSeconds: clamped,
						playbackRate: normalizeBroadcastPlaybackRate(current.playbackRate)
					})
					.onConflictDoNothing()
					.returning({ id: broadcastTimelineSegments.id });
				insertedSegmentId = inserted[0]?.id ?? null;
			}
			undoSnapshot = {
				previousCurrentItemId: current.currentItemId,
				previousPlaybackPositionSeconds: current.playbackPositionSeconds,
				previousPlaybackPlaying: current.playbackPlaying,
				previousPlaybackUpdatedAt: current.playbackUpdatedAt,
				previousOpenSegmentIds,
				insertedSegmentId,
				createdAt: now.getTime()
			};
		}
		await tx
			.update(broadcasts)
			.set({
				currentItemId: item.id,
				playbackPositionSeconds: clamped,
				playbackUpdatedAt: now,
				playbackPlaying: Boolean(playing),
				updatedAt: now
			})
			.where(eq(broadcasts.id, state.id));
		return true;
	});
	if (!updated) return null;
	if (undoSnapshot) rememberHostPlaybackUndo(state.id, undoSnapshot);
	invalidateActiveBroadcastCache(state.id);
	return loadBroadcastState(state.id);
}

/** Reverts the latest host seek/switch if it is still inside the undo window. */
export async function undoLastBroadcastHostPlayback(
	id: string,
	now = new Date()
): Promise<BroadcastState | null> {
	const snapshot = hostPlaybackUndo.get(id);
	if (!snapshot) return null;
	if (now.getTime() - snapshot.createdAt > HOST_PLAYBACK_UNDO_TTL_MS) {
		hostPlaybackUndo.delete(id);
		return null;
	}
	const reverted = await db.transaction(async (tx) => {
		const [locked] = await tx
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.for('update')
			.limit(1);
		if (!locked) return false;
		const current = await loadBroadcastState(id, tx);
		if (!current || current.endedAt) return false;
		if (snapshot.insertedSegmentId) {
			await tx
				.delete(broadcastTimelineSegments)
				.where(eq(broadcastTimelineSegments.id, snapshot.insertedSegmentId));
		}
		if (snapshot.previousOpenSegmentIds.length > 0) {
			await tx
				.update(broadcastTimelineSegments)
				.set({ programEndSeconds: null, audioEndSeconds: null })
				.where(
					and(
						eq(broadcastTimelineSegments.broadcastId, id),
						inArray(broadcastTimelineSegments.id, snapshot.previousOpenSegmentIds)
					)
				);
		}
		await tx
			.update(broadcasts)
			.set({
				currentItemId: snapshot.previousCurrentItemId,
				playbackPositionSeconds: snapshot.previousPlaybackPositionSeconds,
				playbackPlaying: snapshot.previousPlaybackPlaying,
				playbackUpdatedAt: snapshot.previousPlaybackUpdatedAt,
				updatedAt: now
			})
			.where(eq(broadcasts.id, id));
		return true;
	});
	if (!reverted) return null;
	hostPlaybackUndo.delete(id);
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only playback control for subscriber broadcasts. */
export async function setBroadcastPlayback(
	id: string,
	positionSeconds: number,
	playing: boolean,
	now = new Date()
) {
	const initial = await loadBroadcastState(id);
	if (!initial) return null;
	if (!initial.hostUserId || initial.items.length === 0) {
		const clamped = clampHostPlaybackPosition(positionSeconds, initial.durationSeconds);
		await db
			.update(broadcasts)
			.set({
				playbackPositionSeconds: clamped,
				playbackUpdatedAt: now,
				playbackPlaying: Boolean(playing),
				updatedAt: now
			})
			.where(eq(broadcasts.id, id));
		invalidateActiveBroadcastCache(id);
		return loadBroadcastState(id);
	}
	// Materialize any automatic item transitions that happened before this host action.
	const state = (await syncBroadcast(id, now)) ?? initial;
	const currentItem = state.items.find((item) => item.id === state.currentItemId) ?? state.items[0];
	if (!currentItem) return state;
	return applyHostPlaybackChange(state, now, currentItem, positionSeconds, Boolean(playing));
}

/**
 * Host-only manual switch to another playlist item. Closes the previous timeline segment,
 * inserts a new one when playing, and moves the playback cursor to `position` (default 0).
 * Without `playing`, the current play/pause state is preserved.
 */
export async function switchBroadcastItem(
	id: string,
	itemId: string,
	position = 0,
	playing?: boolean,
	now = new Date()
): Promise<BroadcastState | null> {
	const initial = await loadBroadcastState(id);
	if (!initial || !initial.hostUserId || !initial.startedAt || initial.endedAt) return null;
	if (!initial.items.some((item) => item.id === itemId)) return null;
	const state = (await syncBroadcast(id, now)) ?? initial;
	if (state.endedAt) return null;
	const target = state.items.find((item) => item.id === itemId);
	if (!target) return null;
	const nextPlaying = playing ?? state.playbackPlaying;
	return applyHostPlaybackChange(state, now, target, position, nextPlaying);
}

type BroadcastProgramSnapshot = {
	chapterId: string;
	versionId: string;
	title: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	audioUrl: string;
	durationSeconds: number;
};

async function loadBroadcastProgramSnapshots(
	chapterIds: string[]
): Promise<BroadcastProgramSnapshot[] | null> {
	const uniqueIds = [...new Set(chapterIds)];
	if (uniqueIds.length === 0) return null;
	const rows = await db
		.select({
			chapterId: chapters.id,
			title: chapters.title,
			chapterNumber: chapters.chapterNumber,
			audioUrl: chapters.audioUrl,
			durationSeconds: chapters.durationSeconds,
			volumeId: volumes.id,
			volumeTitle: volumes.title,
			bookId: books.id,
			bookTitle: books.title
		})
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.innerJoin(books, eq(volumes.bookId, books.id))
		.where(
			and(
				inArray(chapters.id, uniqueIds),
				eq(chapters.published, true),
				eq(volumes.published, true)
			)
		);
	const byId = new Map(rows.map((row) => [row.chapterId, row]));
	const snapshots: BroadcastProgramSnapshot[] = [];
	for (const chapterId of chapterIds) {
		const row = byId.get(chapterId);
		if (!row) return null;
		snapshots.push({ ...row, versionId: 'default' });
	}
	return snapshots;
}

/** Host-only: append published chapters to a community broadcast playlist while it is live. */
export async function addBroadcastProgramItems(
	id: string,
	chapterIds: string[],
	now = new Date()
): Promise<BroadcastState | null> {
	const initial = await loadBroadcastState(id);
	if (!initial || !initial.startedAt || initial.endedAt) return null;
	const state = (await syncBroadcast(id, now)) ?? initial;
	if (!state.startedAt || state.endedAt) return null;
	if (chapterIds.length === 0 || state.items.length + chapterIds.length > MAX_BROADCAST_ITEMS) {
		return null;
	}
	const snapshots = await loadBroadcastProgramSnapshots(chapterIds);
	if (!snapshots) return null;
	const maxPosition = state.items.reduce((max, item) => Math.max(max, item.position), -1);
	await db.transaction(async (tx) => {
		await tx.insert(broadcastItems).values(
			snapshots.map((snapshot, index) => ({
				...snapshot,
				broadcastId: id,
				position: maxPosition + 1 + index
			}))
		);
		await tx.update(broadcasts).set({ updatedAt: now }).where(eq(broadcasts.id, id));
	});
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only: remove a future, never aired playlist item from a live community broadcast. */
export async function removeBroadcastProgramItem(
	id: string,
	itemId: string,
	now = new Date()
): Promise<BroadcastState | null> {
	const initial = await loadBroadcastState(id);
	if (!initial || !initial.startedAt || initial.endedAt) return null;
	const state = (await syncBroadcast(id, now)) ?? initial;
	if (!state.startedAt || state.endedAt) return null;
	if (!itemId || state.currentItemId === itemId) return null;
	if (!state.items.some((item) => item.id === itemId)) return null;
	if (state.segments.some((segment) => segment.itemId === itemId)) return null;
	const [deleted] = await db
		.delete(broadcastItems)
		.where(and(eq(broadcastItems.id, itemId), eq(broadcastItems.broadcastId, id)))
		.returning({ id: broadcastItems.id });
	if (!deleted) return null;
	await db.update(broadcasts).set({ updatedAt: now }).where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only: reorder unplayed items without moving heard/current positions. */
export async function reorderBroadcastProgramItems(
	id: string,
	itemIds: string[],
	now = new Date()
): Promise<BroadcastState | null> {
	const initial = await loadBroadcastState(id);
	if (!initial || !initial.startedAt || initial.endedAt) return null;
	const state = (await syncBroadcast(id, now)) ?? initial;
	if (!state.startedAt || state.endedAt) return null;
	const ordered = sortBroadcastPlaylist(state.items);
	const lockedItemIds = new Set(state.segments.map((segment) => segment.itemId));
	if (state.currentItemId) lockedItemIds.add(state.currentItemId);
	const nextOrder = resolveBroadcastProgramOrder(ordered, lockedItemIds, itemIds);
	if (!nextOrder) return null;
	if (nextOrder.every((itemId, index) => itemId === ordered[index]?.id)) return state;
	await db.transaction(async (tx) => {
		for (const [index, itemId] of nextOrder.entries()) {
			await tx
				.update(broadcastItems)
				.set({ position: index })
				.where(and(eq(broadcastItems.id, itemId), eq(broadcastItems.broadcastId, id)));
		}
		await tx.update(broadcasts).set({ updatedAt: now }).where(eq(broadcasts.id, id));
	});
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only auto-start switch for a scheduled broadcast; enabling after the timer syncs it live. */
export async function setBroadcastAutoStart(
	id: string,
	enabled?: boolean,
	now = new Date()
): Promise<BroadcastState | null> {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	if (state.startedAt || state.endedAt) return null;
	const synced = (await syncBroadcast(id, now)) ?? state;
	if (synced.startedAt || synced.endedAt) return null;
	const next = typeof enabled === 'boolean' ? enabled : !synced.autoStart;
	await db.update(broadcasts).set({ autoStart: next, updatedAt: now }).where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return (await syncBroadcast(id, now)) ?? loadBroadcastState(id);
}

/**
 * Host playback speed change. During live host playback the current open segment is closed at the
 * current anchor and a new open segment starts with the new rate, so replay preserves the change.
 */
export async function setBroadcastPlaybackRate(
	id: string,
	rate: number,
	now = new Date()
): Promise<BroadcastState | null> {
	const initial = await loadBroadcastState(id);
	if (!initial || !initial.hostUserId || initial.endedAt) return null;
	const normalized = normalizeBroadcastPlaybackRate(rate);
	if (!initial.startedAt) {
		await db
			.update(broadcasts)
			.set({ playbackRate: normalized, updatedAt: now })
			.where(eq(broadcasts.id, id));
		invalidateActiveBroadcastCache(id);
		return loadBroadcastState(id);
	}
	const state = (await syncBroadcast(id, now)) ?? initial;
	if (state.endedAt) return null;
	if (Math.abs(normalizeBroadcastPlaybackRate(state.playbackRate) - normalized) < 0.0001) {
		return state;
	}
	const updated = await db.transaction(async (tx) => {
		const [locked] = await tx
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.for('update')
			.limit(1);
		if (!locked) return false;
		const current = (await loadBroadcastState(id, tx)) ?? state;
		if (current.endedAt) return false;
		if (Math.abs(normalizeBroadcastPlaybackRate(current.playbackRate) - normalized) < 0.0001) {
			return true;
		}
		const currentItem =
			current.items.find((item) => item.id === current.currentItemId) ?? current.items[0];
		if (!currentItem) {
			await tx
				.update(broadcasts)
				.set({ playbackRate: normalized, updatedAt: now })
				.where(eq(broadcasts.id, id));
			return true;
		}
		const rawPosition =
			broadcastPlaybackPosition(current, now) ?? current.playbackPositionSeconds ?? 0;
		const clamped = clampHostPlaybackPosition(rawPosition, currentItem.durationSeconds);
		const { programSeconds } = await closeOpenBroadcastSegment(current, now, tx);
		if (current.playbackPlaying) {
			await tx
				.insert(broadcastTimelineSegments)
				.values({
					broadcastId: id,
					itemId: currentItem.id,
					programStartSeconds: programSeconds,
					audioStartSeconds: clamped,
					playbackRate: normalized
				})
				.onConflictDoNothing();
		}
		await tx
			.update(broadcasts)
			.set({
				playbackRate: normalized,
				playbackPositionSeconds: clamped,
				playbackUpdatedAt: now,
				playbackPlaying: current.playbackPlaying,
				updatedAt: now
			})
			.where(eq(broadcasts.id, id));
		return true;
	});
	if (!updated) return null;
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only "show this illustration to everyone" control. */
export async function setBroadcastIllustration(id: string, illustrationId: string | null) {
	const state = await loadBroadcastState(id);
	if (!state) return null;
	if (illustrationId) {
		const images = await getBroadcastIllustrations(state.id, state);
		if (!images.some((image) => image.id === illustrationId)) return null;
	}
	await db
		.update(broadcasts)
		.set({ activeIllustrationId: illustrationId, updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

export async function setBroadcastChatEnabled(id: string, enabled: boolean) {
	await db
		.update(broadcasts)
		.set({ chatEnabled: Boolean(enabled), updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}
