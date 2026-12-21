import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { audioVersions, broadcastListeners, broadcasts } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import {
	ACTIVE_LISTENER_WINDOW_MS,
	broadcastKind,
	canManageBroadcast,
	loadBroadcastState,
	markBroadcastEnded,
	markBroadcastStarted,
	syncBroadcast
} from '$lib/server/broadcasts';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import {
	canCreateCommunityBroadcast,
	canManageCommunityBroadcast
} from '$lib/server/subscription-access';
import {
	applyBroadcastSyncState,
	broadcastItemSnapshotsSql,
	broadcastListKindState,
	broadcastSearchCondition
} from '$lib/server/broadcast-list';
import {
	getBroadcastItemsView,
	normalizeBroadcastSearch,
	broadcastSearchPattern
} from '$lib/broadcasts/list';
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import type { Actions, PageServerLoad } from './$types';

function text(form: FormData, key: string, maxLength = 5000): string {
	return String(form.get(key) ?? '')
		.trim()
		.slice(0, maxLength);
}

async function loadBroadcastRows(searchQuery: string) {
	const pattern = broadcastSearchPattern(searchQuery);
	const rows = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			description: broadcasts.description,
			coverUrl: broadcasts.coverUrl,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
			publishedAt: broadcasts.publishedAt,
			versionId: broadcasts.versionId,
			versionTitle: audioVersions.label,
			hostUserId: broadcasts.hostUserId,
			hostName: user.name,
			currentItemId: broadcasts.currentItemId,
			playbackPositionSeconds: broadcasts.playbackPositionSeconds,
			playbackUpdatedAt: broadcasts.playbackUpdatedAt,
			playbackPlaying: broadcasts.playbackPlaying,
			items: broadcastItemSnapshotsSql
		})
		.from(broadcasts)
		.leftJoin(audioVersions, eq(audioVersions.id, broadcasts.versionId))
		.leftJoin(user, eq(broadcasts.hostUserId, user.id))
		.where(pattern ? broadcastSearchCondition(pattern) : undefined)
		.orderBy(desc(broadcasts.publishedAt), desc(broadcasts.scheduledStartAt))
		.limit(100);
	const synced = await Promise.all(
		rows.map(async (row) => applyBroadcastSyncState(row, await syncBroadcast(row.id)))
	);
	const now = new Date();
	const visible = synced
		.map((row) => {
			const view = getBroadcastItemsView(row.items, row.currentItemId);
			const current = view.current;
			const currentItemId = current?.id ?? row.currentItemId;
			return {
				row,
				view,
				current,
				kind: broadcastKind(
					broadcastListKindState(row, row.items, currentItemId, view.durationSeconds),
					now
				)
			};
		})
		.filter(({ kind }) => kind === 'live' || kind === 'scheduled' || kind === 'published');

	const listenerBroadcastIds = visible
		.filter(({ kind }) => kind === 'live' || kind === 'scheduled')
		.map(({ row }) => row.id);
	const listenerCounts = new Map<string, number>();
	if (listenerBroadcastIds.length > 0) {
		const since = new Date(now.getTime() - ACTIVE_LISTENER_WINDOW_MS);
		const listenerRows = await db
			.select({
				broadcastId: broadcastListeners.broadcastId,
				value: count()
			})
			.from(broadcastListeners)
			.where(
				and(
					inArray(broadcastListeners.broadcastId, listenerBroadcastIds),
					isNull(broadcastListeners.leftAt),
					gt(broadcastListeners.lastSeenAt, since)
				)
			)
			.groupBy(broadcastListeners.broadcastId);
		for (const listenerRow of listenerRows) {
			listenerCounts.set(listenerRow.broadcastId, Number(listenerRow.value ?? 0));
		}
	}

	return visible.map(({ row, view, current, kind }) => ({
		id: row.id,
		title: row.title,
		description: row.description,
		coverUrl: row.coverUrl,
		scheduledStartAt: row.scheduledStartAt,
		startedAt: row.startedAt,
		endedAt: row.endedAt,
		publishedAt: row.publishedAt,
		versionId: row.versionId,
		versionTitle: row.versionTitle,
		hostUserId: row.hostUserId,
		hostName: row.hostName,
		kind,
		listeners: kind === 'live' || kind === 'scheduled' ? (listenerCounts.get(row.id) ?? 0) : 0,
		durationSeconds: view.durationSeconds,
		itemCount: view.count,
		itemsPreview: view.preview,
		itemsHiddenCount: view.hiddenCount,
		currentItem: current,
		chapterTitle: current?.title ?? '',
		volumeTitle: current?.volumeTitle ?? '',
		bookTitle: current?.bookTitle ?? ''
	}));
}

async function loadMyBroadcastRows(userId: string) {
	const rows = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
			publishedAt: broadcasts.publishedAt,
			chatEnabled: broadcasts.chatEnabled,
			saveRecording: broadcasts.saveRecording,
			currentItemId: broadcasts.currentItemId,
			items: broadcastItemSnapshotsSql
		})
		.from(broadcasts)
		.where(eq(broadcasts.hostUserId, userId))
		.orderBy(desc(broadcasts.scheduledStartAt))
		.limit(30);
	return rows.map((row) => {
		const view = getBroadcastItemsView(row.items, row.currentItemId);
		return {
			id: row.id,
			title: row.title,
			scheduledStartAt: row.scheduledStartAt,
			startedAt: row.startedAt,
			endedAt: row.endedAt,
			publishedAt: row.publishedAt,
			chatEnabled: row.chatEnabled,
			saveRecording: row.saveRecording,
			chapterTitle: view.current?.title ?? '',
			durationSeconds: view.durationSeconds
		};
	});
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const searchQuery = normalizeBroadcastSearch(url.searchParams.get('q'));
	const currentUser = locals.user;
	const subscriptionActive = currentUser
		? Boolean((await getSubscriptionSummary(currentUser.id)).active)
		: false;
	const canHost = Boolean(
		currentUser && (await canCreateCommunityBroadcast(currentUser.id, currentUser.role))
	);

	const [broadcastItems, myRows] = await Promise.all([
		loadBroadcastRows(searchQuery),
		currentUser ? loadMyBroadcastRows(currentUser.id) : Promise.resolve([])
	]);

	return {
		broadcasts: broadcastItems,
		myBroadcasts: myRows,
		canHost,
		subscriptionActive,
		isAuthenticated: Boolean(currentUser),
		searchQuery
	};
};

export const actions: Actions = {
	startBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await canManageCommunityBroadcast(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const id = text(await request.formData(), 'id', 36);
		const state = await loadBroadcastState(id);
		if (!state) return fail(404, { error: 'Трансляция не найдена' });
		if (!canManageBroadcast(currentUser, state)) {
			return fail(403, { error: 'Недостаточно прав' });
		}
		if (state.endedAt) return fail(400, { error: 'Трансляция уже завершена' });
		await markBroadcastStarted(id);
		return { success: true, message: 'Трансляция начата' };
	},

	endBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await canManageCommunityBroadcast(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const id = text(await request.formData(), 'id', 36);
		const state = await loadBroadcastState(id);
		if (!state) return fail(404, { error: 'Трансляция не найдена' });
		if (!canManageBroadcast(currentUser, state)) {
			return fail(403, { error: 'Недостаточно прав' });
		}
		await markBroadcastEnded(id);
		return { success: true, message: 'Трансляция завершена' };
	},

	deleteBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await canManageCommunityBroadcast(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const id = text(await request.formData(), 'id', 36);
		const [existing] = await db
			.select({
				id: broadcasts.id,
				hostUserId: broadcasts.hostUserId,
				coverUrl: broadcasts.coverUrl,
				startedAt: broadcasts.startedAt,
				endedAt: broadcasts.endedAt
			})
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.limit(1);
		if (!existing) return fail(404, { error: 'Трансляция не найдена' });
		if (!canManageBroadcast(currentUser, existing)) {
			return fail(403, { error: 'Недостаточно прав' });
		}
		if (existing.startedAt && !existing.endedAt) {
			return fail(400, { error: 'Сначала завершите трансляцию' });
		}
		await db.delete(broadcasts).where(eq(broadcasts.id, id));
		if (existing.coverUrl) {
			await maybeDeleteUnusedBroadcastCover(existing.coverUrl);
		}
		return { success: true, message: 'Трансляция удалена' };
	}
};
