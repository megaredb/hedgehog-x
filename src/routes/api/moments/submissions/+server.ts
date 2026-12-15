import { error, json } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	chapterAudioVersions,
	chapterMoments,
	chapters,
	illustrations,
	momentSubmissions
} from '$lib/server/db/schema';
import { loadFeatureSettings } from '$lib/server/site-settings';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { isTrustedRequest } from '$lib/server/request-origin';
import { canUserSubmitTimecodes } from '$lib/moments/access';
import { normalizeVersionId } from '$lib/audio-version';
import type { RequestHandler } from './$types';

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 20;
const submissionRateBuckets = new Map<string, number[]>();

function checkSubmissionRateLimit(userId: string): boolean {
	const now = Date.now();
	const recent = (submissionRateBuckets.get(userId) ?? []).filter(
		(ts) => now - ts < RATE_LIMIT_WINDOW_MS
	);
	if (recent.length >= RATE_LIMIT_MAX) {
		submissionRateBuckets.set(userId, recent);
		return false;
	}
	recent.push(now);
	submissionRateBuckets.set(userId, recent);
	if (submissionRateBuckets.size > 2048) submissionRateBuckets.clear();
	return true;
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) throw error(401, 'Требуется авторизация');
	const rows = await db
		.select({
			id: momentSubmissions.id,
			chapterId: momentSubmissions.chapterId,
			versionId: momentSubmissions.versionId,
			action: momentSubmissions.action,
			illustrationId: momentSubmissions.illustrationId,
			title: momentSubmissions.title,
			timestampSeconds: momentSubmissions.timestampSeconds,
			note: momentSubmissions.note,
			status: momentSubmissions.status,
			reviewComment: momentSubmissions.reviewComment,
			createdAt: momentSubmissions.createdAt,
			reviewedAt: momentSubmissions.reviewedAt
		})
		.from(momentSubmissions)
		.where(eq(momentSubmissions.userId, locals.user.id))
		.orderBy(desc(momentSubmissions.createdAt))
		.limit(50);

	return json({ submissions: rows }, { headers: { 'Cache-Control': 'private, no-store' } });
};

export const POST: RequestHandler = async ({ locals, request, url }) => {
	if (!locals.user) throw error(401, 'Требуется авторизация');
	if (!isTrustedRequest(request, url)) {
		throw error(403, 'Некорректный источник запроса');
	}

	const [featureSettings, subSummary] = await Promise.all([
		loadFeatureSettings(),
		getSubscriptionSummary(locals.user.id).catch(() => null)
	]);

	const allowed = canUserSubmitTimecodes(
		{
			id: locals.user.id,
			role: locals.user.role,
			timecodeAccess: (locals.user as { timecodeAccess?: string | null }).timecodeAccess
		},
		featureSettings,
		{ isSubscriptionBlocked: Boolean(subSummary?.blocked) }
	);
	if (!allowed) {
		throw error(403, 'Отправка таймкодов сейчас отключена или ограничена для вашего аккаунта');
	}

	if (!checkSubmissionRateLimit(locals.user.id)) {
		throw error(429, 'Слишком много заявок. Попробуйте позже.');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Некорректный JSON');
	}
	if (!body || typeof body !== 'object') {
		throw error(400, 'Некорректные данные');
	}

	const input = body as Record<string, unknown>;
	const chapterId = typeof input.chapterId === 'string' ? input.chapterId.trim() : '';
	const versionId = normalizeVersionId(input.versionId);
	const title = typeof input.title === 'string' ? input.title.trim().slice(0, 120) : '';
	const note =
		typeof input.note === 'string' && input.note.trim() ? input.note.trim().slice(0, 300) : null;
	const illustrationId =
		typeof input.illustrationId === 'string' && input.illustrationId.trim()
			? input.illustrationId.trim()
			: null;
	const targetMomentId =
		typeof input.targetMomentId === 'string' && input.targetMomentId.trim()
			? input.targetMomentId.trim()
			: null;
	const rawTime = Number(input.timestampSeconds);

	if (!chapterId) throw error(400, 'Выберите главу');
	if (!title) throw error(400, 'Укажите название момента');
	if (!Number.isFinite(rawTime) || rawTime < 0) {
		throw error(400, 'Укажите корректный таймкод');
	}

	const [chapter] = await db
		.select({
			id: chapters.id,
			volumeId: chapters.volumeId,
			published: chapters.published,
			durationSeconds: chapters.durationSeconds
		})
		.from(chapters)
		.where(eq(chapters.id, chapterId))
		.limit(1);

	if (!chapter || !chapter.published) {
		throw error(404, 'Глава не найдена');
	}

	let maxDuration = chapter.durationSeconds;
	if (versionId !== 'default') {
		const [ver] = await db
			.select({ durationSeconds: chapterAudioVersions.durationSeconds })
			.from(chapterAudioVersions)
			.where(
				and(
					eq(chapterAudioVersions.chapterId, chapterId),
					eq(chapterAudioVersions.versionId, versionId)
				)
			)
			.limit(1);
		if (!ver) throw error(404, 'Версия озвучки для этой главы не найдена');
		maxDuration = ver.durationSeconds;
	}

	const clampedTime = Math.max(0, Math.min(Math.round(rawTime), Math.ceil(maxDuration)));

	if (illustrationId) {
		const [ill] = await db
			.select({ id: illustrations.id, volumeId: illustrations.volumeId })
			.from(illustrations)
			.where(eq(illustrations.id, illustrationId))
			.limit(1);
		if (!ill || ill.volumeId !== chapter.volumeId) {
			throw error(400, 'Иллюстрация не принадлежит этому тому');
		}
	}

	let action: 'create' | 'update' = 'create';
	if (targetMomentId) {
		const [moment] = await db
			.select({ id: chapterMoments.id, chapterId: chapterMoments.chapterId })
			.from(chapterMoments)
			.where(eq(chapterMoments.id, targetMomentId))
			.limit(1);
		if (!moment || moment.chapterId !== chapterId) {
			throw error(400, 'Указанный момент не принадлежит этой главе');
		}
		action = 'update';
	}

	const [created] = await db
		.insert(momentSubmissions)
		.values({
			userId: locals.user.id,
			chapterId,
			versionId,
			action,
			targetMomentId,
			illustrationId,
			title,
			timestampSeconds: clampedTime,
			note,
			status: 'pending'
		})
		.returning({
			id: momentSubmissions.id,
			chapterId: momentSubmissions.chapterId,
			versionId: momentSubmissions.versionId,
			title: momentSubmissions.title,
			timestampSeconds: momentSubmissions.timestampSeconds,
			status: momentSubmissions.status,
			createdAt: momentSubmissions.createdAt
		});

	return json({ submission: created }, { status: 201 });
};
