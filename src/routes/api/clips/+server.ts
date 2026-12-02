import { json, type RequestHandler } from '@sveltejs/kit';
import { randomBytes } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterAudioVersions, chapters, sharedClips } from '$lib/server/db/schema';
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { normalizeVersionId } from '$lib/audio-version';
import { normalizeClipNote, validateClipRange } from '$lib/clips/domain';

const CLIP_RATE_LIMIT = 20;
const CLIP_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_RATE_BUCKETS = 2000;
const rateBuckets = new Map<string, number[]>();

function checkClipRateLimit(userId: string, now = Date.now()): boolean {
	if (rateBuckets.size >= MAX_RATE_BUCKETS) {
		for (const [key, list] of rateBuckets) {
			const fresh = list.filter((ts) => now - ts < CLIP_RATE_WINDOW_MS);
			if (fresh.length === 0) rateBuckets.delete(key);
			else rateBuckets.set(key, fresh);
		}
	}
	const existing = (rateBuckets.get(userId) ?? []).filter((ts) => now - ts < CLIP_RATE_WINDOW_MS);
	if (existing.length >= CLIP_RATE_LIMIT) {
		rateBuckets.set(userId, existing);
		return false;
	}
	existing.push(now);
	rateBuckets.set(userId, existing);
	return true;
}

function generateClipId(): string {
	return randomBytes(8)
		.toString('base64url')
		.replace(/[^a-zA-Z0-9_-]/g, '')
		.slice(0, 10);
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Требуется авторизация' }, { status: 401 });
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
		return json({ error: 'Требуется авторизация' }, { status: 401 });
	}

	const isAdmin = isAdminRole(locals.user.role);
	if (!isAdmin) {
		const subscription = await getSubscriptionSummary(locals.user.id);
		if (!subscription.active) {
			return json(
				{
					error: 'Создание ссылок на фрагменты доступно подписчикам.',
					requiresSubscription: true
				},
				{ status: 403 }
			);
		}
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Некорректный JSON' }, { status: 400 });
	}
	if (!body || typeof body !== 'object') {
		return json({ error: 'Некорректный запрос' }, { status: 400 });
	}

	const payload = body as {
		chapterId?: unknown;
		versionId?: unknown;
		startSeconds?: unknown;
		endSeconds?: unknown;
		note?: unknown;
	};

	const chapterId = typeof payload.chapterId === 'string' ? payload.chapterId.trim() : '';
	if (!chapterId || chapterId.length > 128) {
		return json({ error: 'Не указана глава' }, { status: 400 });
	}

	const versionId = normalizeVersionId(
		typeof payload.versionId === 'string' ? payload.versionId : 'default'
	);

	const [chapter] = await db
		.select({
			id: chapters.id,
			durationSeconds: chapters.durationSeconds,
			published: chapters.published
		})
		.from(chapters)
		.where(eq(chapters.id, chapterId))
		.limit(1);

	if (!chapter || (!chapter.published && !isAdmin)) {
		return json({ error: 'Глава не найдена' }, { status: 404 });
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
			return json({ error: 'Выбранная версия озвучки не найдена' }, { status: 404 });
		}
		trackDuration = versionRow.durationSeconds;
	}

	const validated = validateClipRange(payload.startSeconds, payload.endSeconds, trackDuration);
	if (!validated.ok) {
		return json({ error: validated.error }, { status: 400 });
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
		return json(
			{ error: 'Слишком много созданных фрагментов. Попробуйте чуть позже.' },
			{ status: 429 }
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
