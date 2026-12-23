import { json, type RequestHandler } from '@sveltejs/kit';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterAudioVersions, chapters, sharedClips, volumes } from '$lib/server/db/schema';
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { normalizeVersionId } from '$lib/entities/audio/audio-version';
import { normalizeClipNote, validateClipRange } from '$lib/entities/clip/domain';
import { createRateLimiter } from '$lib/server/rate-limit';
import { jsonError } from '$lib/server/http-json';
import { parseJsonBody } from '$lib/server/validation';

const clipBodySchema = z.looseObject(
	{
		chapterId: z.unknown().optional(),
		versionId: z.unknown().optional(),
		startSeconds: z.unknown().optional(),
		endSeconds: z.unknown().optional(),
		note: z.unknown().optional()
	},
	{ error: 'Некорректный запрос' }
);

const clipRateLimiter = createRateLimiter(20, 10 * 60 * 1000, {
	mode: 'sliding',
	maxEntries: 2_000
});

function checkClipRateLimit(userId: string, now = Date.now()): boolean {
	return clipRateLimiter.allow(userId, now);
}

function generateClipId(): string {
	return randomBytes(8)
		.toString('base64url')
		.replace(/[^a-zA-Z0-9_-]/g, '')
		.slice(0, 10);
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return jsonError(401, 'unauthorized', 'Требуется авторизация');
	}

	const rows = await db
		.select()
		.from(sharedClips)
		.where(eq(sharedClips.userId, locals.user.id))
		.orderBy(desc(sharedClips.createdAt))
		.limit(50);

	return json(
		{ clips: rows },
		{
			headers: { 'Cache-Control': 'private, no-store' }
		}
	);
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) {
		return jsonError(401, 'unauthorized', 'Требуется авторизация');
	}

	const isAdmin = isAdminRole(locals.user.role);
	if (!isAdmin) {
		const subscription = await getSubscriptionSummary(locals.user.id);
		if (!subscription.active) {
			return jsonError(
				403,
				'subscription_required',
				'Создание ссылок на фрагменты доступно подписчикам.',
				{ extra: { requiresSubscription: true } }
			);
		}
	}

	const parsed = await parseJsonBody(request, clipBodySchema, 'Некорректный запрос');
	if (!parsed.ok) return parsed.response;
	const payload = parsed.data;

	const chapterId = typeof payload.chapterId === 'string' ? payload.chapterId.trim() : '';
	if (!chapterId || chapterId.length > 128) {
		return jsonError(400, 'invalid_chapter', 'Не указана глава');
	}

	const versionId = normalizeVersionId(
		typeof payload.versionId === 'string' ? payload.versionId : 'default'
	);

	const [chapter] = await db
		.select({
			id: chapters.id,
			durationSeconds: chapters.durationSeconds,
			published: chapters.published,
			volumePublished: volumes.published
		})
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(eq(chapters.id, chapterId))
		.limit(1);

	if (!chapter || (!isAdmin && (!chapter.published || !chapter.volumePublished))) {
		return jsonError(404, 'chapter_not_found', 'Глава не найдена');
	}

	let trackDuration = chapter.durationSeconds;
	if (versionId !== 'default') {
		const [versionRow] = await db
			.select({ durationSeconds: chapterAudioVersions.durationSeconds })
			.from(chapterAudioVersions)
			.where(
				and(
					eq(chapterAudioVersions.chapterId, chapter.id),
					eq(chapterAudioVersions.versionId, versionId)
				)
			)
			.limit(1);
		if (!versionRow) {
			return jsonError(404, 'version_not_found', 'Выбранная версия озвучки не найдена');
		}
		trackDuration = versionRow.durationSeconds;
	}

	const validated = validateClipRange(payload.startSeconds, payload.endSeconds, trackDuration);
	if (!validated.ok) {
		return jsonError(400, 'invalid_range', validated.error);
	}

	const note = normalizeClipNote(payload.note);

	// Sharing is idempotent: one bookmark keeps exactly one link.
	const [existing] = await db
		.select({
			id: sharedClips.id,
			isPublic: sharedClips.isPublic,
			viewsCount: sharedClips.viewsCount
		})
		.from(sharedClips)
		.where(
			and(
				eq(sharedClips.userId, locals.user.id),
				eq(sharedClips.chapterId, chapter.id),
				eq(sharedClips.versionId, versionId),
				eq(sharedClips.startSeconds, validated.startSeconds),
				eq(sharedClips.endSeconds, validated.endSeconds)
			)
		)
		.limit(1);

	if (existing) {
		return json(
			{
				id: existing.id,
				url: `/bookmarks/${existing.id}`,
				startSeconds: validated.startSeconds,
				endSeconds: validated.endSeconds,
				alreadyShared: true,
				isPublic: existing.isPublic,
				viewsCount: existing.viewsCount
			},
			{ headers: { 'Cache-Control': 'private, no-store' } }
		);
	}

	if (!checkClipRateLimit(locals.user.id)) {
		return jsonError(
			429,
			'rate_limited',
			'Слишком много созданных фрагментов. Попробуйте чуть позже.'
		);
	}

	const id = generateClipId();

	try {
		await db.insert(sharedClips).values({
			id,
			userId: locals.user.id,
			chapterId: chapter.id,
			versionId,
			startSeconds: validated.startSeconds,
			endSeconds: validated.endSeconds,
			note,
			isPublic: true
		});
	} catch (error) {
		// Unique index race: return the link that already exists.
		const [raced] = await db
			.select({ id: sharedClips.id, isPublic: sharedClips.isPublic })
			.from(sharedClips)
			.where(
				and(
					eq(sharedClips.userId, locals.user.id),
					eq(sharedClips.chapterId, chapter.id),
					eq(sharedClips.versionId, versionId),
					eq(sharedClips.startSeconds, validated.startSeconds),
					eq(sharedClips.endSeconds, validated.endSeconds)
				)
			)
			.limit(1);
		if (!raced) throw error;
		return json(
			{
				id: raced.id,
				url: `/bookmarks/${raced.id}`,
				startSeconds: validated.startSeconds,
				endSeconds: validated.endSeconds,
				alreadyShared: true,
				isPublic: raced.isPublic
			},
			{ headers: { 'Cache-Control': 'private, no-store' } }
		);
	}

	return json(
		{
			id,
			url: `/bookmarks/${id}`,
			startSeconds: validated.startSeconds,
			endSeconds: validated.endSeconds,
			note,
			isPublic: true,
			viewsCount: 0
		},
		{
			status: 201,
			headers: { 'Cache-Control': 'private, no-store' }
		}
	);
};
