import { json, type RequestHandler } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { isUniqueViolation } from '$lib/server/db/errors';
import { isAdminRole } from '$lib/server/admin';
import { chapterAudioVersions, chapters, sharedClips } from '$lib/server/db/schema';
import { normalizeClipNote, validateClipRange } from '$lib/clips/domain';

/**
 * Owner (or admin/author) updates the shared link:
 * - isPublic toggles access while preserving views;
 * - startSeconds/endSeconds/note keep the link in sync with an edited bookmark.
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	const id = params.id?.trim();
	if (!id) {
		return json({ error: 'ID не указан' }, { status: 400 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Некорректный JSON' }, { status: 400 });
	}
	const payload = (body && typeof body === 'object' ? body : {}) as {
		isPublic?: unknown;
		startSeconds?: unknown;
		endSeconds?: unknown;
		note?: unknown;
	};

	const hasIsPublic = typeof payload.isPublic === 'boolean';
	const hasRange = payload.startSeconds !== undefined || payload.endSeconds !== undefined;
	const hasNote = payload.note !== undefined;
	if (!hasIsPublic && !hasRange && !hasNote) {
		return json({ error: 'Нет полей для обновления' }, { status: 400 });
	}
	if (
		hasRange &&
		(typeof payload.startSeconds !== 'number' || typeof payload.endSeconds !== 'number')
	) {
		return json({ error: 'Начало и конец фрагмента должны быть числами' }, { status: 400 });
	}

	const [clip] = await db
		.select({
			id: sharedClips.id,
			userId: sharedClips.userId,
			chapterId: sharedClips.chapterId,
			versionId: sharedClips.versionId,
			isPublic: sharedClips.isPublic,
			startSeconds: sharedClips.startSeconds,
			endSeconds: sharedClips.endSeconds,
			note: sharedClips.note,
			viewsCount: sharedClips.viewsCount
		})
		.from(sharedClips)
		.where(eq(sharedClips.id, id))
		.limit(1);
	if (!clip) {
		return json({ error: 'Фрагмент не найден' }, { status: 404 });
	}
	if (clip.userId !== locals.user.id && !isAdminRole(locals.user.role)) {
		return json({ error: 'Недостаточно прав' }, { status: 403 });
	}

	const changes: {
		isPublic?: boolean;
		startSeconds?: number;
		endSeconds?: number;
		note?: string | null;
	} = {};

	if (hasIsPublic) changes.isPublic = payload.isPublic as boolean;

	if (hasRange) {
		const [chapter] = await db
			.select({ durationSeconds: chapters.durationSeconds })
			.from(chapters)
			.where(eq(chapters.id, clip.chapterId))
			.limit(1);
		if (!chapter) {
			return json({ error: 'Глава не найдена' }, { status: 404 });
		}

		let trackDuration = chapter.durationSeconds;
		if (clip.versionId !== 'default') {
			const [version] = await db
				.select({ durationSeconds: chapterAudioVersions.durationSeconds })
				.from(chapterAudioVersions)
				.where(
					and(
						eq(chapterAudioVersions.chapterId, clip.chapterId),
						eq(chapterAudioVersions.versionId, clip.versionId)
					)
				)
				.limit(1);
			if (!version) {
				return json({ error: 'Версия озвучки не найдена' }, { status: 404 });
			}
			trackDuration = version.durationSeconds;
		}

		const validated = validateClipRange(payload.startSeconds, payload.endSeconds, trackDuration);
		if (!validated.ok) {
			return json({ error: validated.error }, { status: 400 });
		}
		changes.startSeconds = validated.startSeconds;
		changes.endSeconds = validated.endSeconds;
	}

	if (hasNote) changes.note = normalizeClipNote(payload.note);

	try {
		await db.update(sharedClips).set(changes).where(eq(sharedClips.id, id));
	} catch (error) {
		if (isUniqueViolation(error)) {
			return json({ error: 'Такая ссылка уже существует — измените таймкод' }, { status: 409 });
		}
		throw error;
	}

	return json(
		{
			ok: true,
			isPublic: changes.isPublic ?? clip.isPublic,
			startSeconds: changes.startSeconds ?? clip.startSeconds,
			endSeconds: changes.endSeconds ?? clip.endSeconds,
			note: changes.note !== undefined ? changes.note : clip.note,
			viewsCount: clip.viewsCount
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	const id = params.id?.trim();
	if (!id) {
		return json({ error: 'ID не указан' }, { status: 400 });
	}

	const [clip] = await db
		.select({ id: sharedClips.id, userId: sharedClips.userId })
		.from(sharedClips)
		.where(eq(sharedClips.id, id))
		.limit(1);

	if (!clip) {
		return json({ error: 'Фрагмент не найден' }, { status: 404 });
	}

	if (clip.userId !== locals.user.id && !isAdminRole(locals.user.role)) {
		return json({ error: 'Недостаточно прав' }, { status: 403 });
	}

	await db.delete(sharedClips).where(eq(sharedClips.id, id));
	return json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
