import { and, asc, desc, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastListeners, broadcastMessages, broadcastViews } from '$lib/server/db';
import { user } from '$lib/server/db';
import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
import { sanitizeDisplayName } from '$lib/shared/lib/utils';
import { getBroadcastSubscriptionFlags, hasBroadcastAccess } from '$lib/server/broadcast-access';
import { setBoundedCache } from '$lib/server/broadcast-cache';

function mapParticipantRow(
	row: {
		id: string;
		name: string;
		role: string | null;
		customName: string | null;
		image: string | null;
		customAvatar: string | null;
		telegramAvatar: string | null;
		discordAvatar: string | null;
	},
	premium: boolean
): BroadcastParticipant {
	return {
		id: row.id,
		name: sanitizeDisplayName(row.customName?.trim() || row.name),
		role: row.role ?? 'user',
		image: resolveUserAvatarSrc(row),
		premium
	};
}

export const ACTIVE_LISTENER_WINDOW_MS = 30_000;
const MAX_LISTENER_COUNT_CACHE = 500;
const VIEW_DEDUP_WINDOW_MS = 60_000;
const listenerCountCache = new Map<string, { value: number; expiresAt: number }>();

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

export type BroadcastParticipant = {
	id: string;
	name: string;
	role: string;
	image: string | null;
	premium: boolean;
};

export async function activeBroadcastParticipants(
	broadcastId: string,
	now = new Date()
): Promise<BroadcastParticipant[]> {
	const since = new Date(now.getTime() - ACTIVE_LISTENER_WINDOW_MS);
	const rows = await db
		.select({
			id: user.id,
			name: user.name,
			role: user.role,
			customName: user.customName,
			image: user.image,
			customAvatar: user.customAvatar,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar
		})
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
	const premiumByUser = await getBroadcastSubscriptionFlags(rows.map((row) => row.id));
	return rows.map((row) => mapParticipantRow(row, premiumByUser.get(row.id) ?? false));
}

type ParticipantViewer = { id: string; role?: string | null };

/**
 * Participant lists expose account names/avatars, so they follow the same
 * broadcast access gate as `/api/broadcasts/[id]/state` (hasBroadcastAccess).
 * Guests and signed-in users without access get an empty list; the aggregate
 * listener count stays available to everyone.
 */
export async function activeBroadcastParticipantsForViewer(
	currentUser: ParticipantViewer | null | undefined,
	broadcastId: string,
	now = new Date(),
	deps: {
		hasAccess?: (user: ParticipantViewer) => Promise<boolean>;
		loadParticipants?: (broadcastId: string, now?: Date) => Promise<BroadcastParticipant[]>;
	} = {}
): Promise<BroadcastParticipant[]> {
	if (!currentUser) return [];
	if (!(await (deps.hasAccess ?? hasBroadcastAccess)(currentUser))) return [];
	return (deps.loadParticipants ?? activeBroadcastParticipants)(broadcastId, now);
}

export async function broadcastViewerParticipants(
	broadcastId: string
): Promise<BroadcastParticipant[]> {
	const rows = await db
		.select({
			id: user.id,
			name: user.name,
			role: user.role,
			customName: user.customName,
			image: user.image,
			customAvatar: user.customAvatar,
			telegramAvatar: user.telegramAvatar,
			discordAvatar: user.discordAvatar
		})
		.from(broadcastViews)
		.innerJoin(user, eq(user.id, broadcastViews.userId))
		.where(eq(broadcastViews.broadcastId, broadcastId))
		.groupBy(
			user.id,
			user.name,
			user.role,
			user.customName,
			user.image,
			user.customAvatar,
			user.telegramAvatar,
			user.discordAvatar
		)
		.orderBy(asc(user.name))
		.limit(100);
	const premiumByUser = await getBroadcastSubscriptionFlags(rows.map((row) => row.id));
	return rows.map((row) => mapParticipantRow(row, premiumByUser.get(row.id) ?? false));
}

/**
 * Everyone who may be @mentioned in this broadcast's chat: current participants,
 * people who already left (listeners and views remain in history) and message authors.
 */
export async function broadcastMentionableParticipants(
	broadcastId: string
): Promise<BroadcastParticipant[]> {
	const byId = new Map<string, BroadcastParticipant>();
	for (const participant of await broadcastViewerParticipants(broadcastId)) {
		byId.set(participant.id, participant);
	}
	const participantColumns = {
		id: user.id,
		name: user.name,
		role: user.role,
		customName: user.customName,
		image: user.image,
		customAvatar: user.customAvatar,
		telegramAvatar: user.telegramAvatar,
		discordAvatar: user.discordAvatar
	};
	const [listenerRows, authorRows] = await Promise.all([
		db
			.select(participantColumns)
			.from(broadcastListeners)
			.innerJoin(user, eq(user.id, broadcastListeners.userId))
			.where(eq(broadcastListeners.broadcastId, broadcastId))
			.groupBy(
				user.id,
				user.name,
				user.role,
				user.customName,
				user.image,
				user.customAvatar,
				user.telegramAvatar,
				user.discordAvatar
			)
			.limit(200),
		db
			.select(participantColumns)
			.from(broadcastMessages)
			.innerJoin(user, eq(user.id, broadcastMessages.userId))
			.where(
				and(
					eq(broadcastMessages.broadcastId, broadcastId),
					isNotNull(broadcastMessages.userId),
					isNull(broadcastMessages.deletedAt)
				)
			)
			.groupBy(
				user.id,
				user.name,
				user.role,
				user.customName,
				user.image,
				user.customAvatar,
				user.telegramAvatar,
				user.discordAvatar
			)
			.limit(200)
	]);
	const extraRows = [...listenerRows, ...authorRows].filter((row) => !byId.has(row.id));
	const premium = await getBroadcastSubscriptionFlags([...new Set(extraRows.map((row) => row.id))]);
	for (const row of extraRows) {
		byId.set(row.id, mapParticipantRow(row, premium.get(row.id) ?? false));
	}
	return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru')).slice(0, 200);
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
