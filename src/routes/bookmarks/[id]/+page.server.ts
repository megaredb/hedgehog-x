import { error } from '@sveltejs/kit';
import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	bookmarks,
	books,
	chapterAudioVersions,
	chapters,
	sharedClipViews,
	sharedClips,
	volumes
} from '$lib/server/db/schema';
import { user } from '$lib/server/db/auth.schema';
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { isPublicDonor } from '$lib/server/subscriptions/reports';
import type { PageServerLoad } from './$types';

function dayKey(now = new Date()): string {
	return now.toISOString().slice(0, 10);
}

/** One view per viewer per day: signed-in id, otherwise a short hash of IP + UA. */
function buildViewerKey(userId: string | null | undefined, ip: string, ua: string): string {
	if (userId) return `u:${userId}`.slice(0, 80);
	const digest = createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 40);
	return `a:${digest}`;
}

export const load: PageServerLoad = async ({ params, locals, request, getClientAddress }) => {
	const id = params.id?.trim();
	if (!id || id.length > 16) {
		throw error(404, 'Закладка не найдена');
	}

	const [row] = await db
		.select({
			id: sharedClips.id,
			userId: sharedClips.userId,
			isPublic: sharedClips.isPublic,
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
			volumeSortOrder: volumes.sortOrder,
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
	const isOwner = Boolean(locals.user && row && row.userId === locals.user.id);

	if (!row || (!row.chapterPublished && !isAdmin)) {
		throw error(404, 'Закладка не найдена');
	}
	// A disabled public link is a 404 for everyone, including its owner.
	if (!row.isPublic) {
		throw error(404, 'Закладка не найдена');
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

	// Count at most one view per viewer per day (author's own views are ignored).
	let viewsCount = row.viewsCount;
	if (row.isPublic && !isOwner) {
		const viewerKey = buildViewerKey(
			locals.user?.id,
			getClientAddress(),
			request.headers.get('user-agent') ?? ''
		);
		const inserted = await db
			.insert(sharedClipViews)
			.values({ clipId: row.id, viewerKey, viewedOn: dayKey() })
			.onConflictDoNothing()
			.returning({ clipId: sharedClipViews.clipId });
		if (inserted.length > 0) {
			viewsCount += 1;
			void db
				.update(sharedClips)
				.set({ viewsCount: sql`${sharedClips.viewsCount} + 1` })
				.where(eq(sharedClips.id, row.id))
				.catch(() => {});
		}
	}

	const authorIsPublicDonor = await isPublicDonor(row.userId);

	let canSave = false;
	let alreadySaved = false;
	if (locals.user) {
		if (isAdmin) {
			canSave = true;
		} else {
			const subscription = await getSubscriptionSummary(locals.user.id);
			canSave = subscription.active;
		}
		if (!isOwner) {
			const [saved] = await db
				.select({ id: bookmarks.id })
				.from(bookmarks)
				.where(
					and(
						eq(bookmarks.userId, locals.user.id),
						eq(bookmarks.chapterId, row.chapterId),
						eq(bookmarks.versionId, row.versionId),
						eq(bookmarks.timestampSeconds, row.startSeconds),
						eq(bookmarks.endTimestampSeconds, row.endSeconds)
					)
				)
				.limit(1);
			alreadySaved = Boolean(saved);
		}
	}

	return {
		viewer: {
			isAuthenticated: Boolean(locals.user),
			isOwner,
			canSave: canSave && !isOwner,
			alreadySaved
		},
		authorIsPublicDonor,
		isPublic: row.isPublic,
		clip: {
			id: row.id,
			chapterId: row.chapterId,
			versionId: row.versionId,
			startSeconds: row.startSeconds,
			endSeconds: row.endSeconds,
			note: row.note,
			viewsCount,
			createdAt: row.createdAt.toISOString(),
			authorName: row.authorName ?? null,
			authorImage: row.authorImage ?? null,
			authorUserId: row.userId ?? null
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
			sortOrder: row.volumeSortOrder,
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
