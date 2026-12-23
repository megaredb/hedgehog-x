import { db } from '$lib/server/db';
import {
	volumeLikes,
	chapterLikes,
	audioVersions,
	chapterAudioVersions,
	chapterMoments
} from '$lib/server/db/schema';
import { asc, inArray, count } from 'drizzle-orm';
import { createHash } from 'node:crypto';

export const GET = async ({ params, request }) => {
	const { bookId } = params;

	// Fetch full book hierarchy (Book -> Volumes -> Chapters & Illustrations)
	const bookData = await db.query.books.findFirst({
		where: (books, { eq }) => eq(books.id, bookId),
		with: {
			volumes: {
				where: (volumes, { eq }) => eq(volumes.published, true),
				orderBy: (volumes, { asc }) => [asc(volumes.sortOrder), asc(volumes.volumeNumber)],
				with: {
					chapters: {
						where: (chapters, { eq }) => eq(chapters.published, true),
						orderBy: (chapters, { asc }) => [asc(chapters.chapterNumber)]
					},
					illustrations: {
						orderBy: (illustrations, { asc }) => [asc(illustrations.sortOrder)]
					}
				}
			}
		}
	});

	if (!bookData) {
		return new Response('Not found', { status: 404 });
	}

	const volumeIds = bookData.volumes.map((v) => v.id);
	const chapterIds = bookData.volumes.flatMap((v) => v.chapters.map((c) => c.id));

	const [volLikesCounts, chLikesCounts, audioVersionRows, chapterVersionRows, chapterMomentRows] =
		await Promise.all([
			volumeIds.length > 0
				? db
						.select({
							volumeId: volumeLikes.volumeId,
							count: count()
						})
						.from(volumeLikes)
						.where(inArray(volumeLikes.volumeId, volumeIds))
						.groupBy(volumeLikes.volumeId)
				: [],
			chapterIds.length > 0
				? db
						.select({
							chapterId: chapterLikes.chapterId,
							versionId: chapterLikes.versionId,
							count: count()
						})
						.from(chapterLikes)
						.where(inArray(chapterLikes.chapterId, chapterIds))
						.groupBy(chapterLikes.chapterId, chapterLikes.versionId)
				: [],
			db.select().from(audioVersions).orderBy(audioVersions.sortOrder),
			chapterIds.length > 0
				? db
						.select()
						.from(chapterAudioVersions)
						.where(inArray(chapterAudioVersions.chapterId, chapterIds))
				: [],
			chapterIds.length > 0
				? db
						.select()
						.from(chapterMoments)
						.where(inArray(chapterMoments.chapterId, chapterIds))
						.orderBy(asc(chapterMoments.timestampSeconds), asc(chapterMoments.sortOrder))
				: []
		]);

	const volLikesMap = new Map(volLikesCounts.map((v) => [v.volumeId, Number(v.count)]));
	const chLikesMap = new Map(
		chLikesCounts
			.filter((c) => c.versionId === 'default')
			.map((c) => [c.chapterId, Number(c.count)])
	);
	const chapterVersionLikes = chLikesCounts.map((c) => ({
		chapterId: c.chapterId,
		versionId: c.versionId,
		count: Number(c.count)
	}));

	const enrichedVolumes = bookData.volumes.map((v) => ({
		...v,
		likesCount: volLikesMap.get(v.id) ?? 0,
		chapters: v.chapters.map((c) => ({
			...c,
			likesCount: chLikesMap.get(c.id) ?? 0
		}))
	}));

	const responsePayload = {
		...bookData,
		volumes: enrichedVolumes,
		chapterVersionLikes,
		audioVersions: audioVersionRows,
		chapterAudioVersions: chapterVersionRows,
		chapterMoments: chapterMomentRows
	};

	const payloadString = JSON.stringify(responsePayload);
	const etag = `W/"${createHash('sha1').update(payloadString).digest('hex')}"`;

	// Check client If-None-Match ETag header
	const clientEtag = request.headers.get('if-none-match');
	if (clientEtag === etag) {
		return new Response(null, {
			status: 304,
			headers: {
				ETag: etag,
				'Cache-Control': 'public, max-age=0, must-revalidate'
			}
		});
	}

	return new Response(payloadString, {
		status: 200,
		headers: {
			'Content-Type': 'application/json',
			ETag: etag,
			'Cache-Control': 'public, max-age=0, must-revalidate'
		}
	});
};
