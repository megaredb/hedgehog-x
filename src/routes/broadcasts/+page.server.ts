import { fail } from '@sveltejs/kit';
import { and, desc, eq, gte, isNull } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcasts, chapters, volumes, books } from '$lib/server/db/schema';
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
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { uploadImage, deleteFromStorage } from '$lib/server/storage/r2';
import { parseMoscowLocalDateTime } from '$lib/utils/time';
import type { Actions, PageServerLoad } from './$types';

const MAX_SCHEDULE_DAYS = 30;
const MAX_CREATE_PER_DAY = 3;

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

export const load: PageServerLoad = async ({ locals, url }) => {
	const currentUser = locals.user;
	const subscriptionActive = currentUser
		? Boolean((await getSubscriptionSummary(currentUser.id)).active)
		: false;
	const isAdmin = Boolean(currentUser && isAdminRole(currentUser.role));
	const canHost = Boolean(currentUser && (subscriptionActive || isAdmin));

	const [broadcastItems, chapterRows, myRows] = await Promise.all([
		loadBroadcastRows(),
		canHost
			? db
					.select({
						id: chapters.id,
						title: chapters.title,
						durationSeconds: chapters.durationSeconds,
						volumeTitle: volumes.title,
						bookTitle: books.title
					})
					.from(chapters)
					.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
					.innerJoin(books, eq(books.id, volumes.bookId))
					.where(eq(chapters.published, true))
					.orderBy(desc(chapters.createdAt))
					.limit(300)
			: Promise.resolve([]),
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

	const editId = url.searchParams.get('edit');
	let editing = null;
	if (currentUser && editId) {
		const [row] = await db
			.select({
				id: broadcasts.id,
				chapterId: broadcasts.chapterId,
				title: broadcasts.title,
				description: broadcasts.description,
				coverUrl: broadcasts.coverUrl,
				scheduledStartAt: broadcasts.scheduledStartAt,
				startedAt: broadcasts.startedAt,
				chatEnabled: broadcasts.chatEnabled,
				saveRecording: broadcasts.saveRecording,
				chapterTitle: chapters.title
			})
			.from(broadcasts)
			.innerJoin(chapters, eq(chapters.id, broadcasts.chapterId))
			.where(and(eq(broadcasts.id, editId), eq(broadcasts.hostUserId, currentUser.id)))
			.limit(1);
		if (row && !row.startedAt) {
			editing = { ...row, scheduledStartAt: row.scheduledStartAt.toISOString() };
		}
	}

	return {
		broadcasts: broadcastItems,
		chapters: chapterRows,
		myBroadcasts: myRows,
		editing,
		canHost,
		subscriptionActive
	};
};

async function userCanHost(userId: string, role: string | null | undefined): Promise<boolean> {
	if (isAdminRole(role)) return true;
	return Boolean((await getSubscriptionSummary(userId)).active);
}

export const actions: Actions = {
	createBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		if (!(await userCanHost(currentUser.id, currentUser.role))) {
			return fail(403, { error: 'Нужна активная подписка' });
		}
		const form = await request.formData();
		const chapterId = text(form, 'chapterId', 128);
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const chatEnabled = form.get('chatEnabled') !== 'false';
		const keepRecording = form.get('keepRecording') === 'true';
		const scheduled = parseMoscowLocalDateTime(text(form, 'scheduledStartAt', 64));
		if (!chapterId || !title) return fail(400, { error: 'Выберите главу и укажите название' });
		if (!scheduled) return fail(400, { error: 'Укажите корректное время начала' });
		const now = Date.now();
		if (scheduled.getTime() < now - 5 * 60 * 1000) {
			return fail(400, { error: 'Время начала уже прошло' });
		}
		if (scheduled.getTime() > now + MAX_SCHEDULE_DAYS * 24 * 60 * 60 * 1000) {
			return fail(400, { error: 'Начать можно не позже чем через 30 дней' });
		}

		const [chapter] = await db
			.select({ id: chapters.id, published: chapters.published })
			.from(chapters)
			.where(eq(chapters.id, chapterId))
			.limit(1);
		if (!chapter || !chapter.published) {
			return fail(404, { error: 'Глава не найдена или ещё не опубликована' });
		}

		const [active] = await db
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(and(eq(broadcasts.hostUserId, currentUser.id), isNull(broadcasts.endedAt)))
			.limit(1);
		if (active) {
			return fail(400, { error: 'У вас уже есть активная или запланированная трансляция' });
		}
		const dayStart = new Date();
		dayStart.setHours(0, 0, 0, 0);
		const today = await db
			.select({ id: broadcasts.id })
			.from(broadcasts)
			.where(and(eq(broadcasts.hostUserId, currentUser.id), gte(broadcasts.createdAt, dayStart)));
		if (today.length >= MAX_CREATE_PER_DAY) {
			return fail(400, { error: 'Не больше 3 трансляций в день' });
		}

		let coverUrl: string | null = null;
		let coverBlurhash: string | null = null;
		const coverFile = form.get('coverFile');
		if (coverFile instanceof File && coverFile.size > 0) {
			try {
				const uploaded = await uploadImage(Buffer.from(await coverFile.arrayBuffer()), {
					folder: 'broadcasts'
				});
				coverUrl = uploaded.url;
				coverBlurhash = uploaded.blurhash;
			} catch (error) {
				return fail(400, {
					error: error instanceof Error ? error.message : 'Не удалось загрузить обложку'
				});
			}
		}

		const [created] = await db
			.insert(broadcasts)
			.values({
				chapterId,
				title,
				description: description || null,
				coverUrl,
				coverBlurhash,
				scheduledStartAt: scheduled,
				saveRecording: keepRecording,
				publishAfterEnd: keepRecording,
				chatEnabled,
				hostUserId: currentUser.id,
				createdBy: currentUser.id
			})
			.returning({ id: broadcasts.id });
		return { success: true, message: 'Трансляция создана', broadcastId: created.id };
	},

	updateBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
		const form = await request.formData();
		const id = text(form, 'id', 36);
		const [existing] = await db.select().from(broadcasts).where(eq(broadcasts.id, id)).limit(1);
		if (!existing) return fail(404, { error: 'Трансляция не найдена' });
		if (!canManageBroadcast(currentUser, existing)) {
			return fail(403, { error: 'Недостаточно прав' });
		}
		if (existing.startedAt) {
			return fail(400, { error: 'Трансляция уже началась' });
		}
		const chapterId = text(form, 'chapterId', 128);
		const title = text(form, 'title', 255);
		const description = text(form, 'description', 4000);
		const chatEnabled = form.get('chatEnabled') !== 'false';
		const keepRecording = form.get('keepRecording') === 'true';
		const scheduled = parseMoscowLocalDateTime(text(form, 'scheduledStartAt', 64));
		if (!chapterId || !title || !scheduled) {
			return fail(400, { error: 'Заполните главу, название и время' });
		}
		const [chapter] = await db
			.select({ id: chapters.id, published: chapters.published })
			.from(chapters)
			.where(eq(chapters.id, chapterId))
			.limit(1);
		if (!chapter || !chapter.published) {
			return fail(404, { error: 'Глава не найдена или ещё не опубликована' });
		}

		let coverUrl = existing.coverUrl;
		let coverBlurhash = existing.coverBlurhash;
		const coverFile = form.get('coverFile');
		if (coverFile instanceof File && coverFile.size > 0) {
			try {
				const uploaded = await uploadImage(Buffer.from(await coverFile.arrayBuffer()), {
					folder: 'broadcasts'
				});
				coverUrl = uploaded.url;
				coverBlurhash = uploaded.blurhash;
			} catch (error) {
				return fail(400, {
					error: error instanceof Error ? error.message : 'Не удалось загрузить обложку'
				});
			}
		}
		await db
			.update(broadcasts)
			.set({
				chapterId,
				title,
				description: description || null,
				coverUrl,
				coverBlurhash,
				scheduledStartAt: scheduled,
				saveRecording: keepRecording,
				publishAfterEnd: keepRecording,
				chatEnabled,
				updatedAt: new Date()
			})
			.where(eq(broadcasts.id, id));
		if (existing.coverUrl && existing.coverUrl !== coverUrl) {
			await deleteFromStorage(existing.coverUrl).catch(() => {});
		}
		return { success: true, message: 'Трансляция обновлена' };
	},

	startBroadcast: async ({ request, locals }) => {
		const currentUser = locals.user;
		if (!currentUser) return fail(401, { error: 'Требуется вход' });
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
		const form = await request.formData();
		const id = text(form, 'id', 36);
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
		if (existing.coverUrl) await deleteFromStorage(existing.coverUrl).catch(() => {});
		return { success: true, message: 'Трансляция удалена' };
	}
};
