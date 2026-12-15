import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { chapterMoments, illustrations, momentSubmissions } from '$lib/server/db/schema';
import { normalizeVersionId } from '$lib/audio-version';

export interface ChapterMomentRow {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	timestampSeconds: number;
	illustrationId: string | null;
	sortOrder: number;
	imageUrl: string | null;
	blurhash: string | null;
	caption: string | null;
}

export async function getChapterMoments(
	chapterId: string,
	versionId = 'default',
	options?: { fallbackToDefault?: boolean }
): Promise<ChapterMomentRow[]> {
	const normalizedVersion = normalizeVersionId(versionId);
	const loadForVersion = (targetVersion: string) =>
		db
			.select({
				id: chapterMoments.id,
				chapterId: chapterMoments.chapterId,
				versionId: chapterMoments.versionId,
				title: chapterMoments.title,
				timestampSeconds: chapterMoments.timestampSeconds,
				illustrationId: chapterMoments.illustrationId,
				sortOrder: chapterMoments.sortOrder,
				imageUrl: illustrations.imageUrl,
				blurhash: illustrations.blurhash,
				caption: illustrations.caption
			})
			.from(chapterMoments)
			.leftJoin(illustrations, eq(illustrations.id, chapterMoments.illustrationId))
			.where(
				and(
					eq(chapterMoments.chapterId, chapterId),
					eq(chapterMoments.versionId, targetVersion)
				)
			)
			.orderBy(asc(chapterMoments.timestampSeconds), asc(chapterMoments.sortOrder));

	const rows = await loadForVersion(normalizedVersion);
	if (rows.length > 0 || normalizedVersion === 'default' || !options?.fallbackToDefault) {
		return rows;
	}
	return loadForVersion('default');
}

export async function getChapterIllustrationMoments(chapterId: string, versionId = 'default') {
	const normalizedVersion = normalizeVersionId(versionId);
	const loadForVersion = (targetVersion: string) =>
		db
			.select({
				id: chapterMoments.id,
				imageUrl: illustrations.imageUrl,
				caption: illustrations.caption,
				showAtSeconds: chapterMoments.timestampSeconds,
				sortOrder: chapterMoments.sortOrder
			})
			.from(chapterMoments)
			.innerJoin(illustrations, eq(illustrations.id, chapterMoments.illustrationId))
			.where(
				and(
					eq(chapterMoments.chapterId, chapterId),
					eq(chapterMoments.versionId, targetVersion),
					isNotNull(chapterMoments.illustrationId)
				)
			)
			.orderBy(asc(chapterMoments.timestampSeconds), asc(chapterMoments.sortOrder));

	const rows = await loadForVersion(normalizedVersion);
	if (rows.length > 0 || normalizedVersion === 'default') return rows;
	return loadForVersion('default');
}

export async function getPendingMomentSubmissionsCount(): Promise<number> {
	const [row] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(momentSubmissions)
		.where(eq(momentSubmissions.status, 'pending'));
	return Number(row?.count ?? 0);
}
