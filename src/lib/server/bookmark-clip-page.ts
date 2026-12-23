import { error, type ServerLoadEvent } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	bookmarks,
	books,
	chapterAudioVersions,
	chapters,
	sharedClips,
	volumes
} from '$lib/server/db';
import { user } from '$lib/server/db';
import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { isPublicDonor } from '$lib/server/subscriptions/reports';
import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';

export const load = async ({ params, locals }: ServerLoadEvent) => {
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
			authorCustomAvatar: user.customAvatar,
			authorTelegramAvatar: user.telegramAvatar,
			authorDiscordAvatar: user.discordAvatar,
			chapterTitle: chapters.title,
			chapterNumber: chapters.chapterNumber,
			chapterAudioUrl: chapters.audioUrl,
			chapterDurationSeconds: chapters.durationSeconds,
			chapterPublished: chapters.published,
			volumePublished: volumes.published,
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

	if (!row || (!isAdmin && (!row.chapterPublished || !row.volumePublished))) {
		throw error(404, 'Закладка не найдена');
	}
	// A disabled public link is a 404 for everyone, including its owner.
	if (!row.isPublic) {
		throw error(404, 'Закладка не найдена');
	}

	const [versionRows, authorIsPublicDonor, subscription, savedRows, authorSubscription] =
		await Promise.all([
			row.versionId !== 'default'
				? db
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
						.limit(1)
				: Promise.resolve([]),
			isPublicDonor(row.userId),
			locals.user && !isAdmin ? getSubscriptionSummary(locals.user.id) : Promise.resolve(null),
			locals.user && !isOwner
				? db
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
						.limit(1)
				: Promise.resolve([]),
			row.userId ? getSubscriptionSummary(row.userId) : Promise.resolve(null)
		]);

	const versionRow = versionRows[0];
	const audioUrl = versionRow ? versionRow.audioUrl : row.chapterAudioUrl;
	const trackTitle = versionRow?.title || row.chapterTitle;

	const canSave = locals.user ? (isAdmin ? true : Boolean(subscription?.active)) : false;
	const alreadySaved = Boolean(savedRows[0]);
	const authorAvatar = resolveUserAvatarSrc({
		customAvatar: row.authorCustomAvatar,
		image: row.authorImage,
		telegramAvatar: row.authorTelegramAvatar,
		discordAvatar: row.authorDiscordAvatar
	});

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
			viewsCount: row.viewsCount,
			createdAt: row.createdAt.toISOString(),
			authorName: row.authorName ?? null,
			authorImage: authorAvatar,
			authorPremium: Boolean(authorSubscription?.active),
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

export type BookmarkClipPageData = Awaited<ReturnType<typeof load>>;
