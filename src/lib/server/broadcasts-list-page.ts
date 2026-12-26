import { fail, redirect, type ServerLoadEvent, type Actions } from '@sveltejs/kit';
import { authRedirectHref } from '$lib/shared/lib/protected-routes';
import { actions as broadcastEditorActions } from '$lib/server/broadcasts-new-page';
import { formText as text } from '$lib/shared/lib/form';
import { and, count, desc, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { audioVersions, broadcastListeners, broadcasts } from '$lib/server/db';
import { user } from '$lib/server/db';
import { ACTIVE_LISTENER_WINDOW_MS, broadcastKind, syncBroadcast } from '$lib/server/broadcasts';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { cancelExpiredScheduledForUser } from '$lib/server/broadcast-edit-policy';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';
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
} from '$lib/entities/broadcast';
import { buildBroadcastReplayTimeline } from '$lib/entities/broadcast';
import {
	runBroadcastHostCommand,
	type BroadcastHostCommandResult
} from '$lib/server/broadcast-host-command';

async function loadBroadcastRows(searchQuery: string, currentUserId: string | null) {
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
			cancelledAt: broadcasts.cancelledAt,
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
		rows.map(async (row) => {
			const state = await syncBroadcast(row.id);
			return { row: applyBroadcastSyncState(row, state), state };
		})
	);
	const now = new Date();
	const visible = synced
		.map(({ row, state }) => {
			const view = getBroadcastItemsView(row.items, row.currentItemId);
			const current = view.current;
			const currentItemId = current?.id ?? row.currentItemId;
			const kind = broadcastKind(
				broadcastListKindState(row, row.items, currentItemId, view.durationSeconds),
				now
			);
			const displayDuration =
				kind === 'published' && state
					? buildBroadcastReplayTimeline(state).programDurationSeconds
					: view.durationSeconds;
			return { row, view, current, kind, displayDuration, state };
		})
		.filter(({ kind, row, state }) => {
			if (row.cancelledAt || state?.cancelledAt) return row.hostUserId === currentUserId;
			return kind === 'live' || kind === 'scheduled' || kind === 'published';
		});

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

	return visible.map(({ row, view, current, kind, displayDuration, state }) => ({
		id: row.id,
		title: row.title,
		description: row.description,
		coverUrl: row.coverUrl,
		scheduledStartAt: row.scheduledStartAt,
		startedAt: row.startedAt,
		endedAt: row.endedAt,
		cancelledAt: state?.cancelledAt ?? row.cancelledAt,
		publishedAt: row.publishedAt,
		versionId: row.versionId,
		versionTitle: row.versionTitle,
		hostUserId: row.hostUserId,
		hostName: row.hostName,
		kind,
		listeners: kind === 'live' || kind === 'scheduled' ? (listenerCounts.get(row.id) ?? 0) : 0,
		durationSeconds: displayDuration,
		itemCount: view.count,
		itemsPreview: view.preview,
		itemsHiddenCount: view.hiddenCount,
		currentItem: current,
		chapterTitle: current?.title ?? '',
		volumeTitle: current?.volumeTitle ?? '',
		bookTitle: current?.bookTitle ?? ''
	}));
}

export const load = async ({ locals, url }: ServerLoadEvent) => {
	const searchQuery = normalizeBroadcastSearch(url.searchParams.get('q'));
	const currentUser = locals.user;
	const subscriptionActive = currentUser
		? Boolean((await getSubscriptionSummary(currentUser.id)).active)
		: false;
	const canHost = Boolean(
		currentUser && (await canCreateCommunityBroadcast(currentUser.id, currentUser.role))
	);
	const wantsCreate =
		url.searchParams.get('create') === '1' || Boolean(url.searchParams.get('edit'));
	if (wantsCreate && !currentUser) {
		throw redirect(303, authRedirectHref(url.pathname + url.search));
	}
	if (wantsCreate && !canHost) throw redirect(303, '/broadcasts');
	if (currentUser) await cancelExpiredScheduledForUser(currentUser.id, canHost);

	const broadcastItems = await loadBroadcastRows(searchQuery, currentUser?.id ?? null);

	return {
		broadcasts: broadcastItems,
		currentUserId: currentUser?.id ?? null,
		canHost,
		subscriptionActive,
		isAuthenticated: Boolean(currentUser),
		searchQuery
	};
};

function commandResult(result: BroadcastHostCommandResult) {
	if (!result.ok) return fail(result.status, { error: result.error });
	return { success: true, message: result.message };
}

export const actions = {
	...broadcastEditorActions,

	startBroadcast: async ({ request, locals }) => {
		const id = text(await request.formData(), 'id', 36);
		return commandResult(await runBroadcastHostCommand(locals.user, 'start', id));
	},

	endBroadcast: async ({ request, locals }) => {
		const id = text(await request.formData(), 'id', 36);
		return commandResult(await runBroadcastHostCommand(locals.user, 'end', id));
	},

	deleteBroadcast: async ({ request, locals }) => {
		const id = text(await request.formData(), 'id', 36);
		return commandResult(await runBroadcastHostCommand(locals.user, 'delete', id));
	},

	cancelBroadcast: async ({ request, locals }) => {
		const id = text(await request.formData(), 'id', 36);
		return commandResult(await runBroadcastHostCommand(locals.user, 'cancel', id));
	}
} satisfies Actions;

export type BroadcastsListPageData = Awaited<ReturnType<typeof load>>;
export type BroadcastsListActionData =
	import('@sveltejs/kit').AwaitedActions<typeof actions> | null;
