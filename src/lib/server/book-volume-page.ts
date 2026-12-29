import { error, type ServerLoadEvent } from '@sveltejs/kit';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	audioVersions,
	books,
	chapters,
	chapterAudioVersions,
	chapterMoments,
	chapterLikes,
	illustrations,
	listeningProgress,
	volumes
} from '$lib/server/db';
import { loadSitePage } from '$lib/server/site-content';
import { loadCompletionAudioSettings } from '$lib/server/site-settings';
import { assertVolumeVisible, filterVisibleVolumes } from '$lib/server/volume-visibility';

export const load = async ({
	params,
	locals
}: ServerLoadEvent<{ bookId: string; volumeId: string }>) => {
	const [book] = await db.select().from(books).where(eq(books.id, params.bookId)).limit(1);
	if (!book) throw error(404, 'Книга не найдена');
	const allVolumes = await db
		.select()
		.from(volumes)
		.where(eq(volumes.bookId, book.id))
		.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber));
	const volume = allVolumes.find((v) => v.id === params.volumeId);
	if (!volume) throw error(404, 'Том не найден');
	assertVolumeVisible(locals.user, volume);
	const [
		chapterRows,
		illustrationRows,
		versionRows,
		chapterVersionRows,
		supportPage,
		completionAudio
	] = await Promise.all([
		db
			.select()
			.from(chapters)
			.where(and(eq(chapters.volumeId, volume.id), eq(chapters.published, true)))
			.orderBy(asc(chapters.chapterNumber)),
		db
			.select()
			.from(illustrations)
			.where(eq(illustrations.volumeId, volume.id))
			.orderBy(asc(illustrations.sortOrder)),
		db.select().from(audioVersions).orderBy(asc(audioVersions.sortOrder)),
		db
			.select()
			.from(chapterAudioVersions)
			.innerJoin(chapters, eq(chapterAudioVersions.chapterId, chapters.id))
			.where(and(eq(chapters.volumeId, volume.id), eq(chapters.published, true)))
			.orderBy(asc(chapterAudioVersions.chapterStart)),
		loadSitePage('support'),
		loadCompletionAudioSettings()
	]);
	const chapterMomentsList = chapterRows.length
		? await db
				.select({
					id: chapterMoments.id,
					chapterId: chapterMoments.chapterId,
					versionId: chapterMoments.versionId,
					title: chapterMoments.title,
					timestampSeconds: chapterMoments.timestampSeconds,
					illustrationId: chapterMoments.illustrationId,
					sortOrder: chapterMoments.sortOrder
				})
				.from(chapterMoments)
				.where(
					inArray(
						chapterMoments.chapterId,
						chapterRows.map((chapter) => chapter.id)
					)
				)
				.orderBy(asc(chapterMoments.timestampSeconds), asc(chapterMoments.sortOrder))
		: [];
	const chapterIllustrationTimings = chapterMomentsList
		.filter((moment): moment is typeof moment & { illustrationId: string } =>
			Boolean(moment.illustrationId)
		)
		.map((moment) => ({
			chapterId: moment.chapterId,
			versionId: moment.versionId,
			illustrationId: moment.illustrationId,
			showAtSeconds: moment.timestampSeconds,
			title: moment.title
		}));
	const chapterIds = chapterRows.map((chapter) => chapter.id);
	const [serverProgress, chapterVersionLikes] = await Promise.all([
		locals.user && chapterIds.length
			? db
					.select({
						chapterId: listeningProgress.chapterId,
						versionId: listeningProgress.versionId,
						progressSeconds: listeningProgress.progressSeconds,
						isCompleted: listeningProgress.isCompleted,
						updatedAt: listeningProgress.updatedAt
					})
					.from(listeningProgress)
					.where(
						and(
							eq(listeningProgress.userId, locals.user.id),
							inArray(listeningProgress.chapterId, chapterIds)
						)
					)
			: Promise.resolve([]),
		chapterIds.length
			? db
					.select({
						chapterId: chapterLikes.chapterId,
						versionId: chapterLikes.versionId,
						count: count()
					})
					.from(chapterLikes)
					.where(inArray(chapterLikes.chapterId, chapterIds))
					.groupBy(chapterLikes.chapterId, chapterLikes.versionId)
			: Promise.resolve([])
	]);
	return {
		bookId: params.bookId,
		volumeId: params.volumeId,
		book,
		volume,
		volumes: filterVisibleVolumes(locals.user, allVolumes),
		chapters: chapterRows,
		illustrations: illustrationRows,
		chapterIllustrationTimings,
		chapterMoments: chapterMomentsList,
		audioVersions: versionRows,
		chapterVersions: chapterVersionRows.map(({ chapter_audio_versions }) => chapter_audio_versions),
		chapterVersionLikes,
		serverProgress,
		support: supportPage.data.support,
		completionAudio
	};
};

export type BookVolumePageData = Awaited<ReturnType<typeof load>>;
