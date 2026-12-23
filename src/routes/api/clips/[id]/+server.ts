import { json, type RequestHandler } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { isUniqueViolation } from '$lib/server/db/errors';
import { isAdminRole } from '$lib/server/admin';
import { chapterAudioVersions, chapters, sharedClips } from '$lib/server/db/schema';
import { normalizeClipNote, validateClipRange } from '$lib/entities/clip/domain';
import { jsonError } from '$lib/server/http-json';
import { parseJsonBody } from '$lib/server/validation';

const clipPatchSchema = z.looseObject(
	{
		isPublic: z.unknown().optional(),
		startSeconds: z.unknown().optional(),
		endSeconds: z.unknown().optional(),
		note: z.unknown().optional()
	},
	{ error: 'Некорректный запрос' }
);

/**
 * Owner (or admin/author) updates the shared link:
 * - isPublic toggles access while preserving views;
 * - startSeconds/endSeconds/note keep the link in sync with an edited bookmark.
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return jsonError(401, 'unauthorized', 'Требуется авторизация');
	}

	const id = params.id?.trim();
	if (!id) {
		return jsonError(400, 'invalid_id', 'ID не указан');
	}

	const parsed = await parseJsonBody(request, clipPatchSchema, 'Некорректный запрос');
	if (!parsed.ok) return parsed.response;
	const payload = parsed.data;

	const hasIsPublic = typeof payload.isPublic === 'boolean';
	const hasRange = payload.startSeconds !== undefined || payload.endSeconds !== undefined;
	const hasNote = payload.note !== undefined;
	if (!hasIsPublic && !hasRange && !hasNote) {
		return jsonError(400, 'missing_fields', 'Нет полей для обновления');
	}
	if (
		hasRange &&
		(typeof payload.startSeconds !== 'number' || typeof payload.endSeconds !== 'number')
	) {
		return jsonError(400, 'invalid_range', 'Начало и конец фрагмента должны быть числами');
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
		return jsonError(404, 'not_found', 'Фрагмент не найден');
	}
	if (clip.userId !== locals.user.id && !isAdminRole(locals.user.role)) {
		return jsonError(403, 'forbidden', 'Недостаточно прав');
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
			return jsonError(404, 'chapter_not_found', 'Глава не найдена');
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
				return jsonError(404, 'version_not_found', 'Версия озвучки не найдена');
			}
			trackDuration = version.durationSeconds;
		}

		const validated = validateClipRange(payload.startSeconds, payload.endSeconds, trackDuration);
		if (!validated.ok) {
			return jsonError(400, 'invalid_range', validated.error);
		}
		changes.startSeconds = validated.startSeconds;
		changes.endSeconds = validated.endSeconds;
	}

	if (hasNote) changes.note = normalizeClipNote(payload.note);

	try {
		await db.update(sharedClips).set(changes).where(eq(sharedClips.id, id));
	} catch (error) {
		if (isUniqueViolation(error)) {
			return jsonError(409, 'conflict', 'Такая ссылка уже существует — измените таймкод');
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
		return jsonError(401, 'unauthorized', 'Требуется авторизация');
	}

	const id = params.id?.trim();
	if (!id) {
		return jsonError(400, 'invalid_id', 'ID не указан');
	}

	const [clip] = await db
		.select({ id: sharedClips.id, userId: sharedClips.userId })
		.from(sharedClips)
		.where(eq(sharedClips.id, id))
		.limit(1);

	if (!clip) {
		return jsonError(404, 'not_found', 'Фрагмент не найден');
	}

	if (clip.userId !== locals.user.id && !isAdminRole(locals.user.role)) {
		return jsonError(403, 'forbidden', 'Недостаточно прав');
	}

	await db.delete(sharedClips).where(eq(sharedClips.id, id));
	return json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
