import { error, json } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '$lib/server/db';
import {
	chapterAudioVersions,
	chapterMoments,
	chapters,
	illustrations,
	momentSubmissions,
	volumes
} from '$lib/server/db/schema';
import { loadFeatureSettings } from '$lib/server/site-settings';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { isTrustedRequest } from '$lib/server/request-origin';
import { canUserSubmitTimecodes } from '$lib/entities/moment/access';
import { normalizeVersionId } from '$lib/entities/audio/audio-version';
import { createRateLimiter } from '$lib/server/rate-limit';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const optionalTrimmed = (max: number) =>
	z
		.string()
		.nullish()
		.transform((v) => {
			if (typeof v !== 'string') return null;
			const trimmed = v.trim();
			return trimmed ? trimmed.slice(0, max) : null;
		})
		.optional()
		.transform((v) => v ?? null);

const submissionBodySchema = z.object({
	chapterId: z.string({ error: 'Выберите главу' }).trim().min(1, 'Выберите главу'),
	versionId: z.unknown().optional(),
	title: z
		.string({ error: 'Укажите название момента' })
		.trim()
		.min(1, 'Укажите название момента')
		.transform((v) => v.slice(0, 120)),
	note: optionalTrimmed(300),
	illustrationId: optionalTrimmed(128),
	targetMomentId: optionalTrimmed(128),
	timestampSeconds: z.coerce
		.number({ error: 'Укажите корректный таймкод' })
		.finite('Укажите корректный таймкод')
		.min(0, 'Укажите корректный таймкод')
});

const submissionRateLimiter = createRateLimiter(20, 60 * 60 * 1000, {
	mode: 'sliding',
	maxEntries: 2_048
});

function checkSubmissionRateLimit(userId: string): boolean {
	return submissionRateLimiter.allow(userId);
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
			timecodeAccess: locals.user.timecodeAccess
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

	const input = await requireJsonBody(request, submissionBodySchema, 'Некорректные данные');
	const chapterId = input.chapterId;
	const versionId = normalizeVersionId(input.versionId);
	const title = input.title;
	const note = input.note;
	const illustrationId = input.illustrationId;
	const targetMomentId = input.targetMomentId;
	const rawTime = input.timestampSeconds;

	const [chapter] = await db
		.select({
			id: chapters.id,
			volumeId: chapters.volumeId,
			published: chapters.published,
			volumePublished: volumes.published,
			durationSeconds: chapters.durationSeconds
		})
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(eq(chapters.id, chapterId))
		.limit(1);

	if (!chapter || !chapter.published || !chapter.volumePublished) {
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
