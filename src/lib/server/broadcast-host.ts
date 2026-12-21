import { and, eq, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastTimelineSegments, broadcasts } from '$lib/server/db/schema';
import { getBroadcastIllustrations } from './broadcast-illustrations';
import {
	broadcastPlaybackPosition,
	broadcastProgramTime,
	normalizeSlowModeSeconds,
	type BroadcastPlaylistItem,
	type BroadcastState,
	type ChatSlowModeSeconds
} from '$lib/broadcasts/domain';
import {
	invalidateActiveBroadcastCache,
	loadBroadcastState,
	syncBroadcast
} from './broadcast-state';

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
	if (state.startedAt && !state.endedAt) {
		const programSeconds = broadcastProgramTime(state.startedAt, now) ?? 0;
		const hasOpenSegment = state.segments.some((segment) => segment.programEndSeconds === null);
		if (hasOpenSegment) {
			const rawPosition =
				broadcastPlaybackPosition(state, now) ?? state.playbackPositionSeconds ?? 0;
			const audioEndSeconds = Math.max(0, Math.min(state.durationSeconds, rawPosition));
			await db
				.update(broadcastTimelineSegments)
				.set({ programEndSeconds: programSeconds, audioEndSeconds })
				.where(
					and(
						eq(broadcastTimelineSegments.broadcastId, state.id),
						isNull(broadcastTimelineSegments.programEndSeconds)
					)
				);
		}
		if (playing) {
			await db.insert(broadcastTimelineSegments).values({
				broadcastId: state.id,
				itemId: item.id,
				programStartSeconds: programSeconds,
				audioStartSeconds: clamped
			});
		}
	}
	await db
		.update(broadcasts)
		.set({
			currentItemId: item.id,
			playbackPositionSeconds: clamped,
			playbackUpdatedAt: now,
			playbackPlaying: Boolean(playing),
			updatedAt: now
		})
		.where(eq(broadcasts.id, state.id));
	invalidateActiveBroadcastCache(state.id);
	return loadBroadcastState(state.id);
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

/** Host-only "show this illustration to everyone" control. */
export async function setBroadcastIllustration(id: string, illustrationId: string | null) {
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

export async function setBroadcastChatEnabled(id: string, enabled: boolean) {
	await db
		.update(broadcasts)
		.set({ chatEnabled: Boolean(enabled), updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}
