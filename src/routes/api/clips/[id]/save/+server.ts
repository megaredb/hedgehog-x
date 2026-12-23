import { json } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { bookmarks, chapters, sharedClips, volumes } from '$lib/server/db/schema';
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import type { RequestHandler } from './$types';

/**
 * Saves a shared clip into the current user's bookmarks.
 * Available only with an active subscription (admin/author bypass), mirroring
 * the rules for creating shared clips.
 */
export const POST: RequestHandler = async ({ params, locals }) => {
	const user = locals.user;
	if (!user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	const isAdmin = isAdminRole(user.role);
	if (!isAdmin) {
		const subscription = await getSubscriptionSummary(user.id);
		if (!subscription.active) {
			return json(
				{
					error: 'Сохранение закладки доступно слушателям с активной подпиской',
					needsSubscription: true
				},
				{ status: 403 }
			);
		}
	}

	const id = params.id?.trim();
	if (!id || id.length > 16) {
		return json({ error: 'Фрагмент не найден' }, { status: 404 });
	}

	const [clip] = await db.select().from(sharedClips).where(eq(sharedClips.id, id)).limit(1);
	if (!clip || !clip.isPublic) {
		return json({ error: 'Фрагмент не найден' }, { status: 404 });
	}
	if (clip.userId === user.id) {
		return json({ error: 'Это ваша собственная закладка' }, { status: 400 });
	}

	const [chapter] = await db
		.select({ id: chapters.id, published: chapters.published, volumePublished: volumes.published })
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(eq(chapters.id, clip.chapterId))
		.limit(1);
	if (!chapter || (!isAdmin && (!chapter.published || !chapter.volumePublished))) {
		return json({ error: 'Фрагмент не найден' }, { status: 404 });
	}

	const [existing] = await db
		.select({ id: bookmarks.id })
		.from(bookmarks)
		.where(
			and(
				eq(bookmarks.userId, user.id),
				eq(bookmarks.chapterId, clip.chapterId),
				eq(bookmarks.versionId, clip.versionId),
				eq(bookmarks.timestampSeconds, clip.startSeconds),
				eq(bookmarks.endTimestampSeconds, clip.endSeconds)
			)
		)
		.limit(1);

	if (existing) {
		return json(
			{ ok: true, bookmarkId: existing.id, alreadySaved: true },
			{ headers: { 'Cache-Control': 'private, no-store' } }
		);
	}

	const bookmarkId = randomUUID();
	await db.insert(bookmarks).values({
		id: bookmarkId,
		userId: user.id,
		chapterId: clip.chapterId,
		versionId: clip.versionId,
		timestampSeconds: clip.startSeconds,
		endTimestampSeconds: clip.endSeconds,
		note: clip.note ?? null,
		createdAt: new Date()
	});

	return json({ ok: true, bookmarkId }, { headers: { 'Cache-Control': 'private, no-store' } });
};
