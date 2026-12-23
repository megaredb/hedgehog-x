import { fail } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import {
	books,
	chapterMoments,
	chapters,
	illustrations,
	momentSubmissions,
	volumes
} from '$lib/server/db/schema';
import { isAdminRole, requireAdmin, requireFullAdmin } from '$lib/server/admin';
import { normalizeTimecodeAccess } from '$lib/moments/access';
import { getPendingMomentSubmissionsCount } from '$lib/server/moments';
import { parseTimecode } from '$lib/utils/time';
import { notifyMomentProposalReviewed } from '$lib/server/notifications';
import { createLogger } from '$lib/logger';

const log = createLogger('AdminMoments');
import type { Actions, PageServerLoad } from './$types';

type SubmissionStatus = 'pending' | 'approved' | 'rejected';

async function notifyMomentDecision(id: string, decision: 'approved' | 'rejected'): Promise<void> {
	try {
		const [info] = await db
			.select({
				userId: momentSubmissions.userId,
				title: momentSubmissions.title,
				timestampSeconds: momentSubmissions.timestampSeconds,
				reviewComment: momentSubmissions.reviewComment,
				chapterTitle: chapters.title,
				bookTitle: books.title,
				illustrationUrl: illustrations.imageUrl
			})
			.from(momentSubmissions)
			.innerJoin(chapters, eq(chapters.id, momentSubmissions.chapterId))
			.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
			.innerJoin(books, eq(books.id, volumes.bookId))
			.leftJoin(illustrations, eq(illustrations.id, momentSubmissions.illustrationId))
			.where(eq(momentSubmissions.id, id))
			.limit(1);
		if (!info) return;
		await notifyMomentProposalReviewed({
			submissionId: id,
			userId: info.userId,
			decision,
			title: info.title ?? 'Таймкод',
			bookTitle: info.bookTitle,
			chapterTitle: info.chapterTitle,
			timestampSeconds: info.timestampSeconds,
			reviewComment: info.reviewComment,
			imageUrl: info.illustrationUrl ?? null
		});
	} catch (error) {
		log.warn('Moment decision notification failed', error);
	}
}

function parseStatus(raw: string | null): SubmissionStatus {
	if (raw === 'approved' || raw === 'rejected') return raw;
	return 'pending';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const admin = requireAdmin(locals);
	const status = parseStatus(url.searchParams.get('status'));

	const [rows, pendingCount] = await Promise.all([
		db
			.select({
				id: momentSubmissions.id,
				userId: momentSubmissions.userId,
				userName: user.name,
				userRole: user.role,
				userTimecodeAccess: user.timecodeAccess,
				chapterId: momentSubmissions.chapterId,
				chapterTitle: chapters.title,
				chapterNumber: chapters.chapterNumber,
				chapterAudioUrl: chapters.audioUrl,
				chapterDuration: chapters.durationSeconds,
				volumeId: chapters.volumeId,
				volumeTitle: volumes.title,
				bookId: volumes.bookId,
				bookTitle: books.title,
				versionId: momentSubmissions.versionId,
				action: momentSubmissions.action,
				targetMomentId: momentSubmissions.targetMomentId,
				illustrationId: momentSubmissions.illustrationId,
				illustrationUrl: illustrations.imageUrl,
				illustrationCaption: illustrations.caption,
				title: momentSubmissions.title,
				timestampSeconds: momentSubmissions.timestampSeconds,
				note: momentSubmissions.note,
				status: momentSubmissions.status,
				reviewComment: momentSubmissions.reviewComment,
				createdAt: momentSubmissions.createdAt,
				reviewedAt: momentSubmissions.reviewedAt
			})
			.from(momentSubmissions)
			.innerJoin(user, eq(user.id, momentSubmissions.userId))
			.innerJoin(chapters, eq(chapters.id, momentSubmissions.chapterId))
			.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
			.innerJoin(books, eq(books.id, volumes.bookId))
			.leftJoin(illustrations, eq(illustrations.id, momentSubmissions.illustrationId))
			.where(eq(momentSubmissions.status, status))
			.orderBy(desc(momentSubmissions.createdAt))
			.limit(100),
		getPendingMomentSubmissionsCount()
	]);

	return {
		status,
		pendingCount,
		isFullAdmin: isAdminRole(admin.role),
		submissions: rows
	};
};

export const actions: Actions = {
	approve: async ({ locals, request }) => {
		const admin = requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		const rawTitle = String(form.get('title') ?? '')
			.trim()
			.slice(0, 255);
		const rawTime = parseTimecode(String(form.get('timestampSeconds') ?? ''));
		if (!id) return fail(400, { error: 'Не указана заявка' });

		const reviewComment =
			String(form.get('reviewComment') ?? '')
				.trim()
				.slice(0, 300) || null;

		const outcome = await db.transaction(async (tx) => {
			const [submission] = await tx
				.select()
				.from(momentSubmissions)
				.where(eq(momentSubmissions.id, id))
				.for('update')
				.limit(1);
			if (!submission) return { status: 404 as const, error: 'Заявка не найдена' };
			if (submission.status !== 'pending') {
				return { status: 400 as const, error: 'Заявка уже рассмотрена' };
			}

			const finalTitle = rawTitle || submission.title;
			const finalTime =
				rawTime !== null && rawTime >= 0
					? Math.round(rawTime)
					: Math.round(submission.timestampSeconds);

			if (submission.action === 'update' && submission.targetMomentId) {
				await tx
					.update(chapterMoments)
					.set({
						title: finalTitle,
						timestampSeconds: finalTime,
						illustrationId: submission.illustrationId,
						updatedAt: new Date()
					})
					.where(
						and(
							eq(chapterMoments.id, submission.targetMomentId),
							eq(chapterMoments.chapterId, submission.chapterId)
						)
					);
			} else {
				await tx.insert(chapterMoments).values({
					chapterId: submission.chapterId,
					versionId: submission.versionId,
					title: finalTitle,
					timestampSeconds: finalTime,
					illustrationId: submission.illustrationId,
					sortOrder: 0,
					createdBy: submission.userId
				});
			}

			await tx
				.update(momentSubmissions)
				.set({
					status: 'approved',
					title: finalTitle,
					timestampSeconds: finalTime,
					reviewedBy: admin.id,
					reviewedAt: new Date(),
					reviewComment
				})
				.where(eq(momentSubmissions.id, id));
			return { status: 200 as const };
		});
		if (outcome.status !== 200) return fail(outcome.status, { error: outcome.error });
		await notifyMomentDecision(id, 'approved');

		return { success: true, message: 'Таймкод одобрен и опубликован' };
	},

	reject: async ({ locals, request }) => {
		const admin = requireAdmin(locals);
		const form = await request.formData();
		const id = String(form.get('id') ?? '').trim();
		const reviewComment =
			String(form.get('reviewComment') ?? '')
				.trim()
				.slice(0, 300) || null;
		if (!id) return fail(400, { error: 'Не указана заявка' });

		const [submission] = await db
			.select({ status: momentSubmissions.status })
			.from(momentSubmissions)
			.where(eq(momentSubmissions.id, id))
			.limit(1);
		if (!submission) return fail(404, { error: 'Заявка не найдена' });
		if (submission.status !== 'pending') {
			return fail(400, { error: 'Заявка уже рассмотрена' });
		}

		await db
			.update(momentSubmissions)
			.set({
				status: 'rejected',
				reviewedBy: admin.id,
				reviewedAt: new Date(),
				reviewComment
			})
			.where(eq(momentSubmissions.id, id));
		await notifyMomentDecision(id, 'rejected');

		return { success: true, message: 'Заявка отклонена' };
	},

	setTimecodeAccess: async ({ locals, request }) => {
		requireFullAdmin(locals);
		const form = await request.formData();
		const userId = String(form.get('userId') ?? '').trim();
		const nextAccess = normalizeTimecodeAccess(form.get('timecodeAccess'));
		if (!userId) return fail(400, { error: 'Не указан пользователь' });

		await db.update(user).set({ timecodeAccess: nextAccess }).where(eq(user.id, userId));
		return {
			success: true,
			message:
				nextAccess === 'whitelist'
					? 'Пользователь добавлен в белый список'
					: nextAccess === 'blacklist'
						? 'Пользователь добавлен в чёрный список'
						: 'Доступ пользователя сброшен на стандартный'
		};
	}
};
