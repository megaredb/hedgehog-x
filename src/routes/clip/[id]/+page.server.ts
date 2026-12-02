import { error } from '@sveltejs/kit';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { books, chapterAudioVersions, chapters, sharedClips, volumes } from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const id = params.id?.trim();
	if (!id || id.length > 16) {
		throw error(404, 'Фрагмент не найден');
	}

	const [row] = await db
		.select({
			id: sharedClips.id,
			userId: sharedClips.userId,
			chapterId: sharedClips.chapterId,
			versionId: sharedClips.versionId,
			startSeconds: sharedClips.startSeconds,
			endSeconds: sharedClips.endSeconds,
			note: sharedClips.note,
			viewsCount: sharedClips.viewsCount,
			createdAt: sharedClips.createdAt,
			authorName: user.name,
			authorImage: user.image,
			chapterTitle: chapters.title,
			chapterNumber: chapters.chapterNumber,
			chapterAudioUrl: chapters.audioUrl,
			chapterDurationSeconds: chapters.durationSeconds,
			chapterPublished: chapters.published,
			volumeId: volumes.id,
			volumeNumber: volumes.volumeNumber,
			volumeDisplayLabel: volumes.displayLabel,
			volumeTitle: volumes.title,
			volumeCoverUrl: volumes.coverUrl,
			volumeBlurhash: volumes.blurhash,
			bookId: books.id,
			bookTitle: books.title,
			bookCoverUrl: books.coverUrl,
			bookBlurhash: books.blurhash
		})
		.from(sharedClips)
		.innerJoin(chapters, eq(sharedClips.chapterId, chapters.id))
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.innerJoin(books, eq(volumes.bookId, books.id))
		.leftJoin(user, eq(sharedClips.userId, user.id))
		.where(eq(sharedClips.id, id))
		.limit(1);

	const isAdmin = isAdminRole(locals.user?.role);
	if (!row || (!row.chapterPublished && !isAdmin)) {
		throw error(404, 'Фрагмент не найден');
	}

	let audioUrl = row.chapterAudioUrl;
	let trackTitle = row.chapterTitle;
	if (row.versionId !== 'default') {
		const [versionRow] = await db
			.select({
				audioUrl: chapterAudioVersions.audioUrl,
				title: chapterAudioVersions.title
			})
			.from(chapterAudioVersions)
			.where(
				and(
					eq(chapterAudioVersions.chapterId, row.chapterId),
					eq(chapterAudioVersions.versionId, row.versionId)
				)
			)
			.limit(1);
		if (versionRow) {
			audioUrl = versionRow.audioUrl;
			trackTitle = versionRow.title || trackTitle;
		}
	}

	// Best-effort view counter increment
	void db
		.update(sharedClips)
		.set({ viewsCount: sql`${sharedClips.viewsCount} + 1` })
		.where(eq(sharedClips.id, row.id))
		.catch(() => {});

	const viewer = locals.user
		? {
				isAuthenticated: true,
				canSave: isAdmin || (await getSubscriptionSummary(locals.user.id)).active
			}
		: { isAuthenticated: false, canSave: false };

	return {
		viewer,
		clip: {
			id: row.id,
			chapterId: row.chapterId,
			versionId: row.versionId,
			startSeconds: row.startSeconds,
			endSeconds: row.endSeconds,
			note: row.note,
			viewsCount: row.viewsCount + 1,
			createdAt: row.createdAt.toISOString(),
			authorName: row.authorName ?? null,
			authorImage: row.authorImage ?? null
		},
		audioUrl,
		chapter: {
			id: row.chapterId,
			number: row.chapterNumber,
			title: trackTitle,
			durationSeconds: row.chapterDurationSeconds
		},
		volume: {
			id: row.volumeId,
			volumeNumber: row.volumeNumber,
			displayLabel: row.volumeDisplayLabel,
			title: row.volumeTitle,
			coverUrl: row.volumeCoverUrl,
			blurhash: row.volumeBlurhash
		},
		book: {
			id: row.bookId,
			title: row.bookTitle,
			coverUrl: row.bookCoverUrl,
			blurhash: row.bookBlurhash
		}
	};
};
