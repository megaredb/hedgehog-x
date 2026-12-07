import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastListeners, broadcastViews, broadcasts } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { getBroadcastIllustrations } from './broadcast-illustrations';
import { setBoundedCache } from './broadcast-cache';
import { invalidateActiveBroadcastCache, loadBroadcastState } from './broadcast-state';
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
const MAX_LISTENER_COUNT_CACHE = 500;
const VIEW_DEDUP_WINDOW_MS = 60_000;

const listenerCountCache = new Map<string, { value: number; expiresAt: number }>();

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

export {
	broadcastExists,
	invalidateActiveBroadcastCache,
	loadActiveBroadcast,
	loadBroadcastState,
	markBroadcastEnded,
	markBroadcastStarted,
	publishBroadcast,
	syncBroadcast
} from './broadcast-state';
