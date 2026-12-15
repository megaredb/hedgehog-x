import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts, chapters, volumes, books, audioVersions } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import {
	activeListenerCount,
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
import { maybeDeleteUnusedBroadcastCover } from '$lib/server/storage/r2-orphans';
import type { Actions, PageServerLoad } from './$types';

function text(form: FormData, key: string, maxLength = 5000): string {
	return String(form.get(key) ?? '')
		.trim()
		.slice(0, maxLength);
}

async function loadBroadcastRows() {
	const rows = await db
		.select({
			id: broadcasts.id,
			title: broadcasts.title,
			description: broadcasts.description,
			coverUrl: broadcasts.coverUrl,
			scheduledStartAt: broadcasts.scheduledStartAt,
			startedAt: broadcasts.startedAt,
			endedAt: broadcasts.endedAt,
			durationSeconds: chapters.durationSeconds,
			publishedAt: broadcasts.publishedAt,
			versionId: broadcasts.versionId,
			versionTitle: audioVersions.label,
			hostUserId: broadcasts.hostUserId,
			hostName: user.name,
			chapterTitle: chapters.title,
			volumeTitle: volumes.title,
			bookTitle: books.title
		})
		.from(broadcasts)
		.innerJoin(chapters, eq(chapters.id, broadcasts.chapterId))
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.leftJoin(audioVersions, eq(audioVersions.id, broadcasts.versionId))
		.leftJoin(user, eq(broadcasts.hostUserId, user.id))
		.orderBy(desc(broadcasts.publishedAt), desc(broadcasts.scheduledStartAt))
		.limit(100);
	const synced = await Promise.all(rows.map(async (row) => (await syncBroadcast(row.id)) ?? row));

	const visible = synced
		.map((row) => ({ ...row, kind: broadcastKind(row as never) }))
		.filter((row) => row.kind === 'live' || row.kind === 'scheduled' || row.kind === 'published');
	return Promise.all(
		visible.map(async (row) => ({
			...row,
			listeners:
				row.kind === 'live' || row.kind === 'scheduled' ? await activeListenerCount(row.id) : 0
		}))
	);
}

export const load: PageServerLoad = async ({ locals }) => {
	const currentUser = locals.user;
	const subscriptionActive = currentUser
		? Boolean((await getSubscriptionSummary(currentUser.id)).active)
		: false;
	const canHost = Boolean(
		currentUser && (await canCreateCommunityBroadcast(currentUser.id, currentUser.role))
	);

	const [broadcastItems, myRows] = await Promise.all([
		loadBroadcastRows(),
		currentUser
			? db
					.select({
						id: broadcasts.id,
						title: broadcasts.title,
						scheduledStartAt: broadcasts.scheduledStartAt,
						startedAt: broadcasts.startedAt,
						endedAt: broadcasts.endedAt,
						publishedAt: broadcasts.publishedAt,
						chatEnabled: broadcasts.chatEnabled,
						saveRecording: broadcasts.saveRecording,
						chapterTitle: chapters.title,
						durationSeconds: chapters.durationSeconds
					})
					.from(broadcasts)
					.innerJoin(chapters, eq(chapters.id, broadcasts.chapterId))
					.where(eq(broadcasts.hostUserId, currentUser.id))
					.orderBy(desc(broadcasts.scheduledStartAt))
					.limit(30)
			: Promise.resolve([])
	]);

	return {
		broadcasts: broadcastItems,
		myBroadcasts: myRows,
		canHost,
		subscriptionActive,
		isAuthenticated: Boolean(currentUser)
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
