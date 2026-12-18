import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts } from '$lib/server/db/schema';
import { getBroadcastIllustrations } from './broadcast-illustrations';
import { normalizeSlowModeSeconds, type ChatSlowModeSeconds } from '$lib/broadcasts/domain';
import { invalidateActiveBroadcastCache, loadBroadcastState } from './broadcast-state';

export async function setBroadcastSlowMode(id: string, seconds: ChatSlowModeSeconds | number) {
	const normalized = normalizeSlowModeSeconds(seconds);
	await db
		.update(broadcasts)
		.set({ chatSlowModeSeconds: normalized, updatedAt: new Date() })
		.where(eq(broadcasts.id, id));
	invalidateActiveBroadcastCache(id);
	return loadBroadcastState(id);
}

/** Host-only playback control for subscriber broadcasts. */
export async function setBroadcastPlayback(id: string, positionSeconds: number, playing: boolean) {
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
