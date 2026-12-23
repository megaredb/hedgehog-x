import { db } from '$lib/server/db';
import { formText as text } from '$lib/shared/lib/form';
import { isUniqueViolation } from '$lib/server/db/errors';
import {
	DEFAULT_UPLOAD_SETTINGS,
	deriveMediaDirectBase,
	loadCompletionAudioSettings,
	loadMediaSettings,
	loadMirrors,
	loadUploadSettings,
	saveCompletionAudioSettings,
	saveMediaSettings,
	saveMirrors,
	saveUploadSettings,
	UPLOAD_MAX_MB,
	UPLOAD_MIN_MB
} from '$lib/server/site-settings';
import {
	audioVersions,
	books,
	chapters,
	chapterAudioVersions,
	chapterMoments,
	illustrations,
	volumes
} from '$lib/server/db/schema';
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, max, or, sql } from 'drizzle-orm';
import { clampPage } from '$lib/shared/lib/utils/pagination';
import { requireAdmin } from '$lib/server/admin';
import { notifyNewChapters, notifyNewChaptersInVolume } from '$lib/server/notifications';
import { sanitizeHttpUrl } from '$lib/server/site-content';
import { deleteFromStorage, StorageValidationError } from '$lib/server/storage/r2';
import {
	backfillAssetMetadataForUrl,
	uploadAndCatalogFile
} from '$lib/server/storage/media-catalog';
import { deleteUnusedStorageMedia } from '$lib/server/storage/r2-orphans';
import { fail, type Actions } from '@sveltejs/kit';
import { createLogger } from '$lib/shared/lib/logger';
import { randomUUID } from 'node:crypto';
import { slugify } from '$lib/shared/lib/utils/slugify';
import { collectUniqueMediaUrls } from '$lib/shared/lib/admin-content-helpers';
import { isValidContentStatus, isValidThemeColor } from '$lib/shared/lib/utils/validation';
import { normalizeVersionId } from '$lib/entities/audio/audio-version';
import type { PageServerLoad } from './$types';

const log = createLogger('AdminContent');
import type {
	AdminArchiveTrack,
	AdminAudioVersion,
	AdminBook,
	AdminChapter,
	AdminChapterMoment,
	AdminChapterOption,
	AdminIllustration,
	AdminVolume,
	ContentIntent,
	ContentTab
} from '$lib/features/admin/ui/content/types';

const VERSION_ID_PATTERN = /^[a-z0-9_-]{1,64}$/i;
const BOOK_SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
const VALID_TABS: ContentTab[] = ['chapters', 'illustrations', 'volume'];
const VALID_INTENTS: ContentIntent[] = ['book', 'volume', 'chapter', 'illustration'];
const BUILTIN_VERSION_PRESETS: Record<
	string,
	{ label: string; description: string; sortOrder: number }
> = {
	old: { label: 'Старая версия', description: 'OLD VERSION', sortOrder: 1 }
};

type EditTarget =
	| { kind: 'book'; bookId: string }
	| { kind: 'volume'; bookId: string; volumeId: string }
	| { kind: 'chapter'; bookId: string; volumeId: string; chapterId: string }
	| { kind: 'illustration'; bookId: string; volumeId: string; illustrationId: string };

export const load: PageServerLoad = async ({ locals, url }) => {
	requireAdmin(locals);

	const editId = url.searchParams.get('edit');
	let editTarget: EditTarget | null = null;
	if (editId) editTarget = await resolveEditTarget(editId);

	let requestedBookId = url.searchParams.get('book');
	let requestedVolumeId = url.searchParams.get('volume');
	let openChapterId = url.searchParams.get('chapter');
	const tabHint = url.searchParams.get('tab');
	let editBookId: string | null = null;
	let editIllustrationId: string | null = null;

	if (editTarget) {
		requestedBookId = editTarget.bookId;
		if (editTarget.kind === 'book') {
			editBookId = editTarget.bookId;
			requestedVolumeId = null;
		} else if (editTarget.kind === 'volume') {
			requestedVolumeId = editTarget.volumeId;
		} else if (editTarget.kind === 'chapter') {
			requestedVolumeId = editTarget.volumeId;
			openChapterId = editTarget.chapterId;
		} else {
			requestedVolumeId = editTarget.volumeId;
			editIllustrationId = editTarget.illustrationId;
		}
	}

	if (requestedVolumeId && !requestedBookId) {
		const [volumeRow] = await db
			.select({ bookId: volumes.bookId })
			.from(volumes)
			.where(eq(volumes.id, requestedVolumeId))
			.limit(1);
		if (volumeRow) requestedBookId = volumeRow.bookId;
		else requestedVolumeId = null;
	}

	if (openChapterId) {
		const [chapterRow] = await db
			.select({ id: chapters.id, volumeId: chapters.volumeId, bookId: volumes.bookId })
			.from(chapters)
			.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
			.where(eq(chapters.id, openChapterId))
			.limit(1);
		if (chapterRow) {
			requestedBookId = chapterRow.bookId;
			requestedVolumeId = chapterRow.volumeId;
		} else {
			openChapterId = null;
		}
	}

	const intentValue = url.searchParams.get('new');
	const intent = VALID_INTENTS.includes(intentValue as ContentIntent)
		? (intentValue as ContentIntent)
		: null;

	const [bookRows, volumeCountRows] = await Promise.all([
		db.select().from(books).orderBy(asc(books.sortOrder), asc(books.title)),
		db.select({ bookId: volumes.bookId, total: count() }).from(volumes).groupBy(volumes.bookId)
	]);
	const volumeCountMap = new Map(
		volumeCountRows.map((row) => [row.bookId, Number(row.total ?? 0)])
	);
	const bookList: AdminBook[] = bookRows.map((book) => ({
		...book,
		volumeCount: volumeCountMap.get(book.id) ?? 0
	}));

	const selectedBook = bookList.find((book) => book.id === requestedBookId) ?? bookList[0] ?? null;

	let volumeRows: Array<typeof volumes.$inferSelect> = [];
	if (selectedBook) {
		volumeRows = await db
			.select()
			.from(volumes)
			.where(eq(volumes.bookId, selectedBook.id))
			.orderBy(asc(volumes.sortOrder), asc(volumes.volumeNumber));
	}

	const volumeIds = volumeRows.map((volume) => volume.id);
	const [chapterCountRows, illustrationCountRows, archiveCountRows] = volumeIds.length
		? await Promise.all([
				db
					.select({ volumeId: chapters.volumeId, total: count() })
					.from(chapters)
					.where(inArray(chapters.volumeId, volumeIds))
					.groupBy(chapters.volumeId),
				db
					.select({ volumeId: illustrations.volumeId, total: count() })
					.from(illustrations)
					.where(inArray(illustrations.volumeId, volumeIds))
					.groupBy(illustrations.volumeId),
				db
					.select({ volumeId: chapters.volumeId, total: count() })
					.from(chapterAudioVersions)
					.innerJoin(chapters, eq(chapterAudioVersions.chapterId, chapters.id))
					.where(inArray(chapters.volumeId, volumeIds))
					.groupBy(chapters.volumeId)
			])
		: [[], [], []];
	const chapterCountMap = new Map(
		chapterCountRows.map((row) => [row.volumeId, Number(row.total ?? 0)])
	);
	const illustrationCountMap = new Map(
		illustrationCountRows.map((row) => [row.volumeId, Number(row.total ?? 0)])
	);
	const archiveCountMap = new Map(
		archiveCountRows.map((row) => [row.volumeId, Number(row.total ?? 0)])
	);

	const volumeList: AdminVolume[] = volumeRows.map((volume) => ({
		...volume,
		bookTitle: selectedBook?.title ?? '',
		chapterCount: chapterCountMap.get(volume.id) ?? 0,
		illustrationCount: illustrationCountMap.get(volume.id) ?? 0,
		archiveCount: archiveCountMap.get(volume.id) ?? 0
	}));
	const selectedVolume =
		volumeList.find((volume) => volume.id === requestedVolumeId) ?? volumeList[0] ?? null;

	// Volumes are sorted on the server by the same URL params the client used to
	// sort in memory: back/forward and reloads must match what the URL says.
	const volumeSortParam = url.searchParams.get('vsort');
	const volumeSort =
		volumeSortParam === 'title' || volumeSortParam === 'updated' || volumeSortParam === 'chapters'
			? volumeSortParam
			: 'number';
	const volumeDirection = url.searchParams.get('vdir') === 'desc' ? -1 : 1;
	const sortedVolumeList = [...volumeList].sort((a, b) => {
		let difference: number;
		switch (volumeSort) {
			case 'title':
				difference = a.title.localeCompare(b.title, 'ru');
				break;
			case 'updated':
				difference = new Date(a.updatedAt ?? 0).getTime() - new Date(b.updatedAt ?? 0).getTime();
				break;
			case 'chapters':
				difference = a.chapterCount - b.chapterCount;
				break;
			default:
				difference = a.sortOrder - b.sortOrder || (a.volumeNumber ?? 0) - (b.volumeNumber ?? 0);
		}
		return difference * volumeDirection;
	});

	const CONTENT_PAGE_SIZE = 50;
	const CONTENT_PAGINATION_THRESHOLD = 100;

	const chapterSortParam = url.searchParams.get('csort');
	const chapterSort =
		chapterSortParam === 'title' ||
		chapterSortParam === 'duration' ||
		chapterSortParam === 'updated'
			? chapterSortParam
			: 'number';
	const chapterDir = url.searchParams.get('cdir') === 'desc' ? 'desc' : 'asc';
	const chapterOrderBy =
		chapterSort === 'title'
			? chapterDir === 'desc'
				? [desc(chapters.title), asc(chapters.chapterNumber), asc(chapters.id)]
				: [asc(chapters.title), asc(chapters.chapterNumber), asc(chapters.id)]
			: chapterSort === 'duration'
				? chapterDir === 'desc'
					? [desc(chapters.durationSeconds), asc(chapters.chapterNumber), asc(chapters.id)]
					: [asc(chapters.durationSeconds), asc(chapters.chapterNumber), asc(chapters.id)]
				: chapterSort === 'updated'
					? chapterDir === 'desc'
						? [desc(chapters.updatedAt), asc(chapters.chapterNumber), asc(chapters.id)]
						: [asc(chapters.updatedAt), asc(chapters.chapterNumber), asc(chapters.id)]
					: chapterDir === 'desc'
						? [desc(chapters.chapterNumber), asc(chapters.id)]
						: [asc(chapters.chapterNumber), asc(chapters.id)];

	let chapterList: AdminChapter[] = [];
	let chapterOptions: AdminChapterOption[] = [];
	let totalDuration = 0;
	let nextIllustrationSort = 1;
	let trackList: AdminArchiveTrack[] = [];
	let allVolumeTracks: Array<{
		id: string;
		chapterId: string;
		versionId: string;
		title: string;
		audioUrl: string;
		durationSeconds: number;
	}> = [];
	let illustrationList: AdminIllustration[] = [];
	let chapterMomentList: AdminChapterMoment[] = [];
	let chapterIllustrationTimings: Array<{
		chapterId: string;
		illustrationId: string;
		showAtSeconds: number;
	}> = [];
	let chapterPagination = {
		page: 1,
		pageSize: CONTENT_PAGE_SIZE,
		total: 0
	};
	let illustrationPagination = {
		page: 1,
		pageSize: CONTENT_PAGE_SIZE,
		total: 0
	};

	if (selectedVolume) {
		const totalChaptersCount = selectedVolume.chapterCount;
		const totalIllustrationsCount = selectedVolume.illustrationCount;
		const paginateChapters = totalChaptersCount > CONTENT_PAGINATION_THRESHOLD;
		const paginateIllustrations = totalIllustrationsCount > CONTENT_PAGINATION_THRESHOLD;
		const effectiveChapterPageSize = paginateChapters
			? CONTENT_PAGE_SIZE
			: Math.max(1, totalChaptersCount);
		const effectiveIllustrationPageSize = paginateIllustrations
			? CONTENT_PAGE_SIZE
			: Math.max(1, totalIllustrationsCount);

		const requestedChapterPage = Number.parseInt(url.searchParams.get('cpage') ?? '1', 10);
		let chapterPage = paginateChapters
			? clampPage(requestedChapterPage, totalChaptersCount, CONTENT_PAGE_SIZE)
			: 1;
		const requestedIllustrationPage = Number.parseInt(url.searchParams.get('ipage') ?? '1', 10);
		let illustrationPage = paginateIllustrations
			? clampPage(requestedIllustrationPage, totalIllustrationsCount, CONTENT_PAGE_SIZE)
			: 1;

		if (paginateChapters && openChapterId) {
			const orderedIds = await db
				.select({ id: chapters.id })
				.from(chapters)
				.where(eq(chapters.volumeId, selectedVolume.id))
				.orderBy(...chapterOrderBy);
			const matchIndex = orderedIds.findIndex((row) => row.id === openChapterId);
			if (matchIndex !== -1) {
				chapterPage = Math.floor(matchIndex / CONTENT_PAGE_SIZE) + 1;
			}
		}

		if (paginateIllustrations && editIllustrationId) {
			const orderedIds = await db
				.select({ id: illustrations.id })
				.from(illustrations)
				.where(eq(illustrations.volumeId, selectedVolume.id))
				.orderBy(asc(illustrations.sortOrder), asc(illustrations.createdAt), asc(illustrations.id));
			const matchIndex = orderedIds.findIndex((row) => row.id === editIllustrationId);
			if (matchIndex !== -1) {
				illustrationPage = Math.floor(matchIndex / CONTENT_PAGE_SIZE) + 1;
			}
		}

		chapterPagination = {
			page: chapterPage,
			pageSize: effectiveChapterPageSize,
			total: totalChaptersCount
		};
		illustrationPagination = {
			page: illustrationPage,
			pageSize: effectiveIllustrationPageSize,
			total: totalIllustrationsCount
		};

		const chaptersQuery = db
			.select()
			.from(chapters)
			.where(eq(chapters.volumeId, selectedVolume.id))
			.orderBy(...chapterOrderBy);
		const illustrationsQuery = db
			.select()
			.from(illustrations)
			.where(eq(illustrations.volumeId, selectedVolume.id))
			.orderBy(asc(illustrations.sortOrder), asc(illustrations.createdAt), asc(illustrations.id));

		const [durationRows, optionRows, maxSortRows, pagedChapters, pagedIllustrations] =
			await Promise.all([
				db
					.select({
						totalDuration: sql<number>`coalesce(sum(${chapters.durationSeconds}), 0)::int`
					})
					.from(chapters)
					.where(eq(chapters.volumeId, selectedVolume.id)),
				db
					.select({
						id: chapters.id,
						chapterNumber: chapters.chapterNumber,
						title: chapters.title,
						durationSeconds: chapters.durationSeconds,
						parentChapterId: chapters.parentChapterId,
						audioUrl: chapters.audioUrl
					})
					.from(chapters)
					.where(eq(chapters.volumeId, selectedVolume.id))
					.orderBy(asc(chapters.chapterNumber), asc(chapters.id)),
				db
					.select({
						maxSort: sql<number>`coalesce(max(${illustrations.sortOrder}), 0)::int`
					})
					.from(illustrations)
					.where(eq(illustrations.volumeId, selectedVolume.id)),
				paginateChapters
					? chaptersQuery.limit(CONTENT_PAGE_SIZE).offset((chapterPage - 1) * CONTENT_PAGE_SIZE)
					: chaptersQuery,
				paginateIllustrations
					? illustrationsQuery
							.limit(CONTENT_PAGE_SIZE)
							.offset((illustrationPage - 1) * CONTENT_PAGE_SIZE)
					: illustrationsQuery
			]);

		totalDuration = Number(durationRows[0]?.totalDuration ?? 0);
		chapterOptions = optionRows;
		nextIllustrationSort = Number(maxSortRows[0]?.maxSort ?? 0) + 1;
		chapterList = pagedChapters;
		illustrationList = pagedIllustrations;

		const chapterIds = chapterList.map((chapter) => chapter.id);
		const allChapterIds = chapterOptions.map((chapter) => chapter.id);
		[trackList, chapterMomentList, allVolumeTracks] = await Promise.all([
			chapterIds.length
				? db
						.select({
							id: chapterAudioVersions.id,
							chapterId: chapterAudioVersions.chapterId,
							versionId: chapterAudioVersions.versionId,
							title: chapterAudioVersions.title,
							audioUrl: chapterAudioVersions.audioUrl,
							audioSizeBytes: chapterAudioVersions.audioSizeBytes,
							durationSeconds: chapterAudioVersions.durationSeconds,
							telegramPostUrl: chapterAudioVersions.telegramPostUrl,
							chapterStart: chapterAudioVersions.chapterStart,
							chapterEnd: chapterAudioVersions.chapterEnd,
							createdAt: chapterAudioVersions.createdAt,
							chapterNumber: chapters.chapterNumber,
							chapterTitle: chapters.title,
							chapterAudioUrl: chapters.audioUrl
						})
						.from(chapterAudioVersions)
						.innerJoin(chapters, eq(chapterAudioVersions.chapterId, chapters.id))
						.where(inArray(chapterAudioVersions.chapterId, chapterIds))
						.orderBy(asc(chapters.chapterNumber), asc(chapterAudioVersions.createdAt))
				: Promise.resolve([]),
			allChapterIds.length
				? db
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
						.where(inArray(chapterMoments.chapterId, allChapterIds))
						.orderBy(asc(chapterMoments.timestampSeconds), asc(chapterMoments.sortOrder))
				: Promise.resolve([]),
			allChapterIds.length
				? db
						.select({
							id: chapterAudioVersions.id,
							chapterId: chapterAudioVersions.chapterId,
							versionId: chapterAudioVersions.versionId,
							title: chapterAudioVersions.title,
							audioUrl: chapterAudioVersions.audioUrl,
							durationSeconds: chapterAudioVersions.durationSeconds
						})
						.from(chapterAudioVersions)
						.where(inArray(chapterAudioVersions.chapterId, allChapterIds))
				: Promise.resolve([])
		]);
		chapterIllustrationTimings = chapterMomentList
			.filter((m): m is AdminChapterMoment & { illustrationId: string } =>
				Boolean(m.illustrationId)
			)
			.map((m) => ({
				chapterId: m.chapterId,
				illustrationId: m.illustrationId,
				showAtSeconds: m.timestampSeconds
			}));
	}

	if (openChapterId && !chapterList.some((chapter) => chapter.id === openChapterId)) {
		openChapterId = null;
	}
	if (
		editIllustrationId &&
		!illustrationList.some((illustration) => illustration.id === editIllustrationId)
	) {
		editIllustrationId = null;
	}

	const versionRows: AdminAudioVersion[] = await db
		.select()
		.from(audioVersions)
		.orderBy(asc(audioVersions.sortOrder), asc(audioVersions.id));

	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	let search: {
		q: string;
		books: Array<{
			id: string;
			title: string;
			coverUrl: string | null;
			blurhash: string | null;
			status: string | null;
		}>;
		volumes: Array<{
			id: string;
			title: string;
			volumeNumber: number | null;
			bookId: string;
			bookTitle: string;
		}>;
		chapters: Array<{
			id: string;
			title: string;
			chapterNumber: number;
			durationSeconds: number;
			bookId: string;
			bookTitle: string;
			volumeId: string;
			volumeTitle: string;
			volumeNumber: number | null;
		}>;
		tracks: Array<{
			id: string;
			title: string;
			versionId: string;
			durationSeconds: number;
			chapterId: string;
			chapterTitle: string;
			chapterNumber: number;
			bookId: string;
			bookTitle: string;
			volumeId: string;
			volumeTitle: string;
			volumeNumber: number | null;
		}>;
		illustrations: Array<{
			id: string;
			caption: string | null;
			imageUrl: string;
			blurhash: string | null;
			sortOrder: number;
			bookId: string;
			bookTitle: string;
			volumeId: string;
			volumeTitle: string;
			volumeNumber: number | null;
		}>;
		total: number;
	} | null = null;

	if (q) {
		const pattern = '%' + q + '%';
		const [bookHits, volumeHits, chapterHits, trackHits, illustrationHits] = await Promise.all([
			db
				.select({
					id: books.id,
					title: books.title,
					coverUrl: books.coverUrl,
					blurhash: books.blurhash,
					status: books.status
				})
				.from(books)
				.where(or(ilike(books.title, pattern), ilike(books.id, pattern)))
				.orderBy(asc(books.sortOrder), asc(books.title))
				.limit(20),
			db
				.select({
					id: volumes.id,
					title: volumes.title,
					volumeNumber: volumes.volumeNumber,
					bookId: volumes.bookId,
					bookTitle: books.title
				})
				.from(volumes)
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(
					or(ilike(volumes.title, pattern), ilike(volumes.id, pattern), ilike(books.title, pattern))
				)
				.orderBy(asc(books.sortOrder), asc(volumes.sortOrder), asc(volumes.volumeNumber))
				.limit(30),
			db
				.select({
					id: chapters.id,
					title: chapters.title,
					chapterNumber: chapters.chapterNumber,
					durationSeconds: chapters.durationSeconds,
					bookId: books.id,
					bookTitle: books.title,
					volumeId: volumes.id,
					volumeTitle: volumes.title,
					volumeNumber: volumes.volumeNumber
				})
				.from(chapters)
				.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(or(ilike(chapters.title, pattern), ilike(chapters.id, pattern)))
				.orderBy(
					asc(books.sortOrder),
					asc(volumes.sortOrder),
					asc(volumes.volumeNumber),
					asc(chapters.chapterNumber)
				)
				.limit(30),
			db
				.select({
					id: chapterAudioVersions.id,
					title: chapterAudioVersions.title,
					versionId: chapterAudioVersions.versionId,
					durationSeconds: chapterAudioVersions.durationSeconds,
					chapterId: chapters.id,
					chapterTitle: chapters.title,
					chapterNumber: chapters.chapterNumber,
					bookId: books.id,
					bookTitle: books.title,
					volumeId: volumes.id,
					volumeTitle: volumes.title,
					volumeNumber: volumes.volumeNumber
				})
				.from(chapterAudioVersions)
				.innerJoin(chapters, eq(chapterAudioVersions.chapterId, chapters.id))
				.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(
					or(
						ilike(chapterAudioVersions.title, pattern),
						ilike(chapterAudioVersions.versionId, pattern)
					)
				)
				.orderBy(
					asc(books.sortOrder),
					asc(volumes.sortOrder),
					asc(volumes.volumeNumber),
					asc(chapters.chapterNumber)
				)
				.limit(30),
			db
				.select({
					id: illustrations.id,
					caption: illustrations.caption,
					imageUrl: illustrations.imageUrl,
					blurhash: illustrations.blurhash,
					sortOrder: illustrations.sortOrder,
					bookId: books.id,
					bookTitle: books.title,
					volumeId: volumes.id,
					volumeTitle: volumes.title,
					volumeNumber: volumes.volumeNumber
				})
				.from(illustrations)
				.innerJoin(volumes, eq(illustrations.volumeId, volumes.id))
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(or(ilike(illustrations.caption, pattern), ilike(illustrations.id, pattern)))
				.orderBy(
					asc(books.sortOrder),
					asc(volumes.sortOrder),
					asc(volumes.volumeNumber),
					asc(illustrations.sortOrder)
				)
				.limit(20)
		]);
		search = {
			q,
			books: bookHits,
			volumes: volumeHits,
			chapters: chapterHits,
			tracks: trackHits,
			illustrations: illustrationHits,
			total:
				bookHits.length +
				volumeHits.length +
				chapterHits.length +
				trackHits.length +
				illustrationHits.length
		};
	}

	let tab: ContentTab = 'chapters';
	if (tabHint && VALID_TABS.includes(tabHint as ContentTab)) tab = tabHint as ContentTab;
	if (!tabHint) {
		if (intent === 'illustration' || editTarget?.kind === 'illustration') tab = 'illustrations';
		else if (intent === 'volume' || editTarget?.kind === 'volume') tab = 'volume';
	}

	const [uploadSettings, completionAudio, mediaSettings, mirrors] = await Promise.all([
		loadUploadSettings(true),
		loadCompletionAudioSettings(true),
		loadMediaSettings(true),
		loadMirrors(true)
	]);

	return {
		uploadSettings,
		completionAudio,
		mediaSettings,
		mirrors,
		books: bookList,
		volumes: sortedVolumeList,
		selectedBook,
		selectedVolume,
		chapters: chapterList,
		chapterOptions,
		totalDuration,
		nextIllustrationSort,
		chapterPagination,
		illustrationPagination,
		tracks: trackList,
		allVolumeTracks,
		illustrations: illustrationList,
		chapterMoments: chapterMomentList,
		chapterIllustrationTimings,
		audioVersions: versionRows,
		tab,
		intent,
		editBookId,
		editIllustrationId,
		openChapterId,
		q,
		search
	};
};

async function resolveEditTarget(id: string): Promise<EditTarget | null> {
	const [bookRow] = await db.select({ id: books.id }).from(books).where(eq(books.id, id)).limit(1);
	if (bookRow) return { kind: 'book', bookId: bookRow.id };

	const [volumeRow] = await db
		.select({ id: volumes.id, bookId: volumes.bookId })
		.from(volumes)
		.where(eq(volumes.id, id))
		.limit(1);
	if (volumeRow) return { kind: 'volume', bookId: volumeRow.bookId, volumeId: volumeRow.id };

	const [chapterRow] = await db
		.select({ id: chapters.id, volumeId: chapters.volumeId, bookId: volumes.bookId })
		.from(chapters)
		.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
		.where(eq(chapters.id, id))
		.limit(1);
	if (chapterRow) {
		return {
			kind: 'chapter',
			bookId: chapterRow.bookId,
			volumeId: chapterRow.volumeId,
			chapterId: chapterRow.id
		};
	}

	const [illustrationRow] = await db
		.select({ id: illustrations.id, volumeId: illustrations.volumeId, bookId: volumes.bookId })
		.from(illustrations)
		.innerJoin(volumes, eq(illustrations.volumeId, volumes.id))
		.where(eq(illustrations.id, id))
		.limit(1);
	if (illustrationRow) {
		return {
			kind: 'illustration',
			bookId: illustrationRow.bookId,
			volumeId: illustrationRow.volumeId,
			illustrationId: illustrationRow.id
		};
	}

	return null;
}

type UploadFailure = { error: string; status: number };
type ImageUploadResult = {
	url: string;
	width: number;
	height: number;
	blurhash: string | null;
	themeColor?: string;
	deduplicated?: boolean;
};

async function uploadImageFile(
	file: FormDataEntryValue | null,
	folder: string,
	filenamePrefix: string,
	context?: { bookId?: string | null; volumeId?: string | null; uploadedBy?: string | null }
): Promise<ImageUploadResult | UploadFailure | null> {
	if (!file || !(file instanceof File) || file.size === 0) return null;
	const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
	if (file.size > limits.imageMaxBytes) {
		return {
			error:
				'Размер изображения не должен превышать ' +
				Math.round(limits.imageMaxBytes / 1024 / 1024) +
				' МБ',
			status: 400
		};
	}
	try {
		const uploaded = await uploadAndCatalogFile({
			buffer: Buffer.from(await file.arrayBuffer()),
			type: 'image',
			originalName: file.name,
			contentType: file.type,
			folder,
			filenamePrefix,
			maxBytes: limits.imageMaxBytes,
			bookId: context?.bookId ?? null,
			volumeId: context?.volumeId ?? null,
			uploadedBy: context?.uploadedBy ?? null
		});
		return {
			url: uploaded.url,
			width: uploaded.width ?? 0,
			height: uploaded.height ?? 0,
			blurhash: uploaded.blurhash ?? null,
			themeColor: uploaded.themeColor ?? undefined,
			deduplicated: uploaded.deduplicated
		};
	} catch (e) {
		return {
			error: 'Ошибка загрузки изображения: ' + (e instanceof Error ? e.message : String(e)),
			status: e instanceof StorageValidationError ? 400 : 500
		};
	}
}

type AudioUploadResult = { url: string; size: number; deduplicated?: boolean } | UploadFailure;
type VideoUploadResult = { url: string; deduplicated?: boolean } | UploadFailure;

async function uploadAudioFile(
	file: FormDataEntryValue | null,
	context?: { bookId?: string | null; volumeId?: string | null; uploadedBy?: string | null }
): Promise<AudioUploadResult | null> {
	if (!file || !(file instanceof File) || file.size === 0) return null;
	const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
	if (file.size > limits.audioMaxBytes) {
		return {
			error:
				'Размер аудиофайла не должен превышать ' +
				Math.round(limits.audioMaxBytes / 1024 / 1024) +
				' МБ',
			status: 400
		};
	}
	try {
		const uploaded = await uploadAndCatalogFile({
			buffer: Buffer.from(await file.arrayBuffer()),
			type: 'audio',
			originalName: file.name,
			contentType: file.type,
			folder: 'audio',
			maxBytes: limits.audioMaxBytes,
			bookId: context?.bookId ?? null,
			volumeId: context?.volumeId ?? null,
			uploadedBy: context?.uploadedBy ?? null
		});
		return {
			url: uploaded.url,
			size: uploaded.size || file.size,
			deduplicated: uploaded.deduplicated
		};
	} catch (e) {
		return {
			error: 'Ошибка загрузки аудиофайла: ' + (e instanceof Error ? e.message : String(e)),
			status: e instanceof StorageValidationError ? 400 : 500
		};
	}
}

async function uploadVideoFile(
	file: FormDataEntryValue | null,
	context?: { bookId?: string | null; uploadedBy?: string | null }
): Promise<VideoUploadResult | null> {
	if (!file || !(file instanceof File) || file.size === 0) return null;
	const limits = await loadUploadSettings().catch(() => ({ ...DEFAULT_UPLOAD_SETTINGS }));
	if (file.size > limits.videoMaxBytes) {
		return {
			error:
				'Размер видео не должен превышать ' +
				Math.round(limits.videoMaxBytes / 1024 / 1024) +
				' МБ',
			status: 400
		};
	}
	try {
		const uploaded = await uploadAndCatalogFile({
			buffer: Buffer.from(await file.arrayBuffer()),
			type: 'video',
			originalName: file.name,
			contentType: file.type,
			folder: 'video',
			maxBytes: limits.videoMaxBytes,
			bookId: context?.bookId ?? null,
			uploadedBy: context?.uploadedBy ?? null
		});
		return { url: uploaded.url, deduplicated: uploaded.deduplicated };
	} catch (e) {
		return {
			error: 'Ошибка загрузки видео: ' + (e instanceof Error ? e.message : String(e)),
			status: e instanceof StorageValidationError ? 400 : 500
		};
	}
}

function isUploadFailure(value: unknown): value is UploadFailure {
	return Boolean(value && typeof value === 'object' && 'error' in value);
}

function parseInteger(value: FormDataEntryValue | null): number {
	const raw = String(value ?? '').trim();
	return raw ? Number.parseInt(raw, 10) : Number.NaN;
}

function parseNumber(value: FormDataEntryValue | null): number {
	const raw = String(value ?? '').trim();
	return raw ? Number.parseFloat(raw) : Number.NaN;
}

function positionPercent(form: FormData, key: string): number | null {
	const raw = text(form, key);
	if (!raw) return 50;
	const value = Number.parseInt(raw, 10);
	return Number.isInteger(value) && value >= 0 && value <= 100 ? value : null;
}

async function ensureAudioVersion(versionId: string): Promise<void> {
	const [existing] = await db
		.select({ id: audioVersions.id })
		.from(audioVersions)
		.where(eq(audioVersions.id, versionId))
		.limit(1);
	if (existing) return;
	const preset = BUILTIN_VERSION_PRESETS[versionId];
	await db
		.insert(audioVersions)
		.values({
			id: versionId,
			label: preset?.label ?? versionId,
			description: preset?.description ?? null,
			sortOrder: preset?.sortOrder ?? 10
		})
		.onConflictDoNothing();
}

async function removeAudioIfUnreferenced(audioUrl: string): Promise<void> {
	if (!audioUrl) return;
	try {
		await deleteUnusedStorageMedia([audioUrl]);
	} catch {
		// Best-effort cleanup: the database change already succeeded.
	}
}

async function removeUnreferencedMedia(candidateUrls: string[]): Promise<void> {
	const unique = collectUniqueMediaUrls(candidateUrls);
	if (unique.length === 0) return;

	try {
		await deleteUnusedStorageMedia(unique);
	} catch {
		// Best-effort cleanup: the database deletion already succeeded.
	}
}

function parseOptionalSizeBytes(value: FormDataEntryValue | null): number | null {
	const parsed = parseInteger(value);
	if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
	return parsed;
}

export const actions: Actions = {
	saveUploadSettings: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const fields = ['image', 'audio', 'video', 'document'] as const;
		const values: Record<string, number> = {};
		for (const field of fields) {
			const raw = Number(form.get(field + 'MaxMb'));
			if (!Number.isFinite(raw) || raw < UPLOAD_MIN_MB || raw > UPLOAD_MAX_MB) {
				return fail(400, {
					error: 'Размер должен быть от ' + UPLOAD_MIN_MB + ' до ' + UPLOAD_MAX_MB + ' МБ'
				});
			}
			values[field] = Math.floor(raw * 1024 * 1024);
		}
		await saveUploadSettings({
			imageMaxBytes: values.image,
			audioMaxBytes: values.audio,
			videoMaxBytes: values.video,
			documentMaxBytes: values.document
		});
		return { success: true, message: 'Лимиты загрузки сохранены' };
	},

	saveMirrors: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		let mirrors: unknown;
		try {
			mirrors = JSON.parse(String(form.get('mirrors') ?? '[]'));
		} catch {
			return fail(400, { error: 'Некорректные данные зеркал' });
		}
		if (
			Array.isArray(mirrors) &&
			mirrors.some(
				(mirror) =>
					mirror &&
					typeof mirror === 'object' &&
					!String((mirror as { host?: unknown }).host ?? '').trim()
			)
		) {
			return fail(400, { error: 'У каждого зеркала должен быть указан хост' });
		}
		const mediaProxyEnabled = String(form.get('mediaProxyEnabled') ?? 'true') !== 'false';
		const savedMirrors = await saveMirrors(mirrors);
		await saveMediaSettings({
			mediaProxyEnabled,
			mediaDirectBaseUrl: deriveMediaDirectBase(savedMirrors)
		});
		return { success: true, message: 'Зеркала и прокси сохранены' };
	},

	saveCompletionAudioSettings: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const url = String(form.get('completionAudioUrl') ?? '')
			.trim()
			.slice(0, 1024);
		if (url && !url.startsWith('/api/media/')) {
			try {
				const parsed = new URL(url);
				if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
					return fail(400, { error: 'Аудио должно быть http(s) URL или файлом из R2' });
				}
			} catch {
				return fail(400, { error: 'Некорректный URL аудио' });
			}
		}
		const saved = await saveCompletionAudioSettings({
			enabled: form.get('completionAudioEnabled') === 'true',
			url
		});
		return { success: true, message: 'Аудио завершения тома сохранено', completionAudio: saved };
	},

	booksReorder: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const ids = String(form.get('order') ?? '')
			.split(',')
			.map((id) => id.trim())
			.filter(Boolean);
		if (ids.length === 0) return fail(400, { error: 'Пустой порядок книг' });
		if (new Set(ids).size !== ids.length) {
			return fail(400, { error: 'Порядок содержит повторяющиеся книги' });
		}
		const existing = await db.select({ id: books.id }).from(books);
		const existingIds = new Set(existing.map((row) => row.id));
		if (ids.some((id) => !existingIds.has(id))) {
			return fail(400, { error: 'Одна из книг не найдена' });
		}
		await db.transaction(async (tx) => {
			for (let index = 0; index < ids.length; index += 1) {
				await tx.update(books).set({ sortOrder: index }).where(eq(books.id, ids[index]));
			}
		});
		return { success: true };
	},

	bookSave: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const idInput = text(form, 'id');
		const title = text(form, 'title');
		const description = text(form, 'description') || null;
		const status = text(form, 'status') || 'ongoing';
		const rawTheme = text(form, 'themeColor').replace(/^#/, '') || null;
		const suppliedCoverUrl = text(form, 'coverUrl') || null;
		const suppliedHomeImageUrl = text(form, 'homeImageUrl') || null;
		const suppliedHomeVideoUrl = text(form, 'homeVideoUrl') || null;
		const homeImagePortraitX = positionPercent(form, 'homeImagePortraitX');
		const homeImagePortraitY = positionPercent(form, 'homeImagePortraitY');
		const homeImageLandscapeX = positionPercent(form, 'homeImageLandscapeX');
		const homeImageLandscapeY = positionPercent(form, 'homeImageLandscapeY');
		const homeVideoPortraitX = positionPercent(form, 'homeVideoPortraitX');
		const homeVideoPortraitY = positionPercent(form, 'homeVideoPortraitY');
		const homeVideoLandscapeX = positionPercent(form, 'homeVideoLandscapeX');
		const homeVideoLandscapeY = positionPercent(form, 'homeVideoLandscapeY');

		if (!title) return fail(400, { error: 'Название книги обязательно' });
		if (title.length > 255) return fail(400, { error: 'Название книги длиннее 255 символов' });
		if (!isValidContentStatus(status)) return fail(400, { error: 'Некорректный статус книги' });
		if (
			[
				homeImagePortraitX,
				homeImagePortraitY,
				homeImageLandscapeX,
				homeImageLandscapeY,
				homeVideoPortraitX,
				homeVideoPortraitY,
				homeVideoLandscapeX,
				homeVideoLandscapeY
			].some((value) => value === null)
		) {
			return fail(400, { error: 'Позиции фона должны быть числами от 0 до 100' });
		}
		if (rawTheme && !isValidThemeColor(rawTheme)) {
			return fail(400, { error: 'Цвет темы должен состоять из 6 HEX-символов' });
		}

		const mode = text(form, 'mode');
		const isUpdate = mode ? mode === 'update' : Boolean(idInput);
		if (isUpdate && !idInput) {
			return fail(400, { error: 'ID книги обязателен' });
		}
		if (!isUpdate && idInput) {
			if (idInput.length > 128 || !BOOK_SLUG_PATTERN.test(idInput)) {
				return fail(400, {
					error:
						'ID книги должен содержать только строчные латинские буквы, цифры, «-» и «_» (до 128 символов)'
				});
			}
		}
		const id = isUpdate ? idInput : idInput || slugify(title) || randomUUID().slice(0, 8);
		let oldCoverUrl: string | null = null;
		let oldHomeImageUrl: string | null = null;
		let oldHomeVideoUrl: string | null = null;
		if (isUpdate) {
			const [existing] = await db
				.select({
					coverUrl: books.coverUrl,
					homeImageUrl: books.homeImageUrl,
					homeVideoUrl: books.homeVideoUrl
				})
				.from(books)
				.where(eq(books.id, id))
				.limit(1);
			if (!existing) return fail(404, { error: 'Книга не найдена' });
			oldCoverUrl = existing.coverUrl;
			oldHomeImageUrl = existing.homeImageUrl;
			oldHomeVideoUrl = existing.homeVideoUrl;
		} else {
			const [existing] = await db
				.select({ id: books.id })
				.from(books)
				.where(eq(books.id, id))
				.limit(1);
			if (existing) return fail(409, { error: 'Книга с таким ID уже существует' });
		}

		const uploaded = await uploadImageFile(form.get('coverFile'), 'books', id, {
			bookId: isUpdate ? id : null,
			uploadedBy: locals.user?.id ?? null
		});
		if (isUploadFailure(uploaded)) return fail(uploaded.status, { error: uploaded.error });
		const uploadedHomeImage = await uploadImageFile(form.get('homeImageFile'), 'home', id, {
			bookId: isUpdate ? id : null,
			uploadedBy: locals.user?.id ?? null
		});
		if (isUploadFailure(uploadedHomeImage)) {
			if (uploaded && !uploaded.deduplicated) await deleteFromStorage(uploaded.url).catch(() => {});
			return fail(uploadedHomeImage.status, { error: uploadedHomeImage.error });
		}
		const uploadedHomeVideo = await uploadVideoFile(form.get('homeVideoFile'), {
			bookId: isUpdate ? id : null,
			uploadedBy: locals.user?.id ?? null
		});
		if (isUploadFailure(uploadedHomeVideo)) {
			if (uploaded && !uploaded.deduplicated) await deleteFromStorage(uploaded.url).catch(() => {});
			if (uploadedHomeImage && !uploadedHomeImage.deduplicated) {
				await deleteFromStorage(uploadedHomeImage.url).catch(() => {});
			}
			return fail(uploadedHomeVideo.status, { error: uploadedHomeVideo.error });
		}
		const coverUrl = uploaded ? uploaded.url : suppliedCoverUrl;
		const coverMeta = uploaded
			? {
					width: uploaded.width,
					height: uploaded.height,
					blurhash: uploaded.blurhash,
					themeColor: uploaded.themeColor ?? null
				}
			: await backfillAssetMetadataForUrl(coverUrl, {});
		let themeColor = rawTheme;
		if (!themeColor && coverMeta.themeColor) themeColor = coverMeta.themeColor;
		const homeImageUrl = uploadedHomeImage ? uploadedHomeImage.url : suppliedHomeImageUrl;
		const homeVideoUrl = uploadedHomeVideo ? uploadedHomeVideo.url : suppliedHomeVideoUrl;
		let sortOrder = 0;
		if (!isUpdate) {
			const [maxRow] = await db.select({ value: max(books.sortOrder) }).from(books);
			sortOrder = Number(maxRow?.value ?? -1) + 1;
		}

		try {
			if (isUpdate) {
				const data: Partial<typeof books.$inferInsert> = {
					title,
					description,
					status,
					homeImagePortraitX: homeImagePortraitX!,
					homeImagePortraitY: homeImagePortraitY!,
					homeImageLandscapeX: homeImageLandscapeX!,
					homeImageLandscapeY: homeImageLandscapeY!,
					homeVideoPortraitX: homeVideoPortraitX!,
					homeVideoPortraitY: homeVideoPortraitY!,
					homeVideoLandscapeX: homeVideoLandscapeX!,
					homeVideoLandscapeY: homeVideoLandscapeY!,
					themeColor: themeColor ? themeColor.slice(0, 6) : null
				};
				if (uploaded) {
					data.coverUrl = uploaded.url;
					data.coverWidth = uploaded.width;
					data.coverHeight = uploaded.height;
					data.blurhash = uploaded.blurhash;
				} else if (form.has('coverUrl')) {
					data.coverUrl = suppliedCoverUrl;
					if (!suppliedCoverUrl) {
						data.coverWidth = null;
						data.coverHeight = null;
						data.blurhash = null;
					} else {
						data.coverWidth = coverMeta.width ?? null;
						data.coverHeight = coverMeta.height ?? null;
						data.blurhash = coverMeta.blurhash ?? null;
					}
				}
				if (uploadedHomeImage) data.homeImageUrl = uploadedHomeImage.url;
				else if (form.has('homeImageUrl')) data.homeImageUrl = suppliedHomeImageUrl;
				if (uploadedHomeVideo) data.homeVideoUrl = uploadedHomeVideo.url;
				else if (form.has('homeVideoUrl')) data.homeVideoUrl = suppliedHomeVideoUrl;
				await db.update(books).set(data).where(eq(books.id, id));
				const staleUrls: string[] = [];
				if (data.coverUrl !== undefined && oldCoverUrl && oldCoverUrl !== data.coverUrl) {
					staleUrls.push(oldCoverUrl);
				}
				if (
					data.homeImageUrl !== undefined &&
					oldHomeImageUrl &&
					oldHomeImageUrl !== data.homeImageUrl
				) {
					staleUrls.push(oldHomeImageUrl);
				}
				if (
					data.homeVideoUrl !== undefined &&
					oldHomeVideoUrl &&
					oldHomeVideoUrl !== data.homeVideoUrl
				) {
					staleUrls.push(oldHomeVideoUrl);
				}
				if (staleUrls.length > 0) {
					await deleteUnusedStorageMedia(staleUrls).catch(() => {});
				}
				return { success: true, bookId: id };
			}

			await db.insert(books).values({
				id,
				title,
				description,
				status,
				coverUrl,
				coverWidth: coverMeta.width ?? null,
				coverHeight: coverMeta.height ?? null,
				blurhash: coverMeta.blurhash ?? null,
				homeImageUrl,
				homeVideoUrl,
				homeImagePortraitX: homeImagePortraitX!,
				homeImagePortraitY: homeImagePortraitY!,
				homeImageLandscapeX: homeImageLandscapeX!,
				homeImageLandscapeY: homeImageLandscapeY!,
				homeVideoPortraitX: homeVideoPortraitX!,
				homeVideoPortraitY: homeVideoPortraitY!,
				homeVideoLandscapeX: homeVideoLandscapeX!,
				homeVideoLandscapeY: homeVideoLandscapeY!,
				sortOrder,
				themeColor: themeColor ? themeColor.slice(0, 6) : null
			});
			return { success: true, bookId: id };
		} catch (e) {
			if (uploaded && !uploaded.deduplicated) await deleteFromStorage(uploaded.url).catch(() => {});
			if (uploadedHomeImage && !uploadedHomeImage.deduplicated) {
				await deleteFromStorage(uploadedHomeImage.url).catch(() => {});
			}
			if (uploadedHomeVideo && !uploadedHomeVideo.deduplicated) {
				await deleteFromStorage(uploadedHomeVideo.url).catch(() => {});
			}
			if (isUniqueViolation(e)) {
				return fail(409, { error: 'Книга с таким ID уже существует' });
			}
			return fail(500, {
				error: 'Ошибка сохранения книги: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	volumeSave: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const idInput = text(form, 'id');
		const bookId = text(form, 'bookId');
		const volumeNumberInput = text(form, 'volumeNumber');
		const volumeNumber = volumeNumberInput ? parseInteger(volumeNumberInput) : null;
		const sortOrderInput = text(form, 'sortOrder');
		const requestedSortOrder = sortOrderInput ? parseInteger(sortOrderInput) : null;
		const title = text(form, 'title');
		const displayLabel = text(form, 'displayLabel') || null;
		const badgeLabel = text(form, 'badgeLabel') || null;
		const description = text(form, 'description') || null;
		const status = text(form, 'status') || 'ongoing';
		const hasPublished = form.has('published');
		const published = String(form.get('published') ?? 'false') === 'true';
		const suppliedCoverUrl = text(form, 'coverUrl') || null;

		if (!bookId) return fail(400, { error: 'Необходимо выбрать книгу' });
		if (!title) return fail(400, { error: 'Название тома обязательно' });
		if (title.length > 255) return fail(400, { error: 'Название тома длиннее 255 символов' });
		if (displayLabel && displayLabel.length > 120) {
			return fail(400, { error: 'Отображаемое название длиннее 120 символов' });
		}
		if (badgeLabel && badgeLabel.length > 80) {
			return fail(400, { error: 'Дополнительная метка длиннее 80 символов' });
		}
		if (volumeNumber !== null && (!Number.isInteger(volumeNumber) || volumeNumber < 1)) {
			return fail(400, { error: 'Номер тома должен быть целым положительным числом или пустым' });
		}
		if (
			requestedSortOrder !== null &&
			(!Number.isInteger(requestedSortOrder) || requestedSortOrder < 0)
		) {
			return fail(400, { error: 'Порядок сортировки должен быть целым неотрицательным числом' });
		}
		if (!isValidContentStatus(status)) return fail(400, { error: 'Некорректный статус тома' });

		const [bookRow] = await db
			.select({ id: books.id })
			.from(books)
			.where(eq(books.id, bookId))
			.limit(1);
		if (!bookRow) return fail(404, { error: 'Книга не найдена' });

		const isUpdate = Boolean(idInput);
		const [maxSortRow] = await db
			.select({ value: max(volumes.sortOrder) })
			.from(volumes)
			.where(eq(volumes.bookId, bookId));
		const sortOrder = requestedSortOrder ?? Number(maxSortRow?.value ?? 0) + 1;
		const id = isUpdate
			? idInput
			: bookId +
				'_vol_' +
				(volumeNumber ?? 'extra') +
				'_' +
				(slugify(title) || randomUUID().slice(0, 6));
		let oldCoverUrl: string | null = null;
		let notifyOnPublish = false;
		if (isUpdate) {
			const [existing] = await db
				.select({ coverUrl: volumes.coverUrl, published: volumes.published })
				.from(volumes)
				.where(eq(volumes.id, id))
				.limit(1);
			if (!existing) return fail(404, { error: 'Том не найден' });
			oldCoverUrl = existing.coverUrl;
			notifyOnPublish = hasPublished && published && !existing.published;
		}

		const uploaded = await uploadImageFile(form.get('coverFile'), 'volumes', id, {
			bookId,
			volumeId: isUpdate ? id : null,
			uploadedBy: locals.user?.id ?? null
		});
		if (isUploadFailure(uploaded)) return fail(uploaded.status, { error: uploaded.error });
		const coverUrl = uploaded ? uploaded.url : suppliedCoverUrl;
		const volumeCoverMeta = uploaded
			? { width: uploaded.width, height: uploaded.height, blurhash: uploaded.blurhash }
			: await backfillAssetMetadataForUrl(coverUrl, {});

		try {
			if (isUpdate) {
				const data: Partial<typeof volumes.$inferInsert> = {
					bookId,
					volumeNumber,
					sortOrder,
					displayLabel,
					badgeLabel,
					title,
					description,
					status
				};
				if (uploaded) {
					data.coverUrl = uploaded.url;
					data.coverWidth = uploaded.width;
					data.coverHeight = uploaded.height;
					data.blurhash = uploaded.blurhash;
				} else if (form.has('coverUrl')) {
					data.coverUrl = suppliedCoverUrl;
					if (!suppliedCoverUrl) {
						data.coverWidth = null;
						data.coverHeight = null;
						data.blurhash = null;
					} else {
						data.coverWidth = volumeCoverMeta.width ?? null;
						data.coverHeight = volumeCoverMeta.height ?? null;
						data.blurhash = volumeCoverMeta.blurhash ?? null;
					}
				}
				if (hasPublished) data.published = published;
				await db.update(volumes).set(data).where(eq(volumes.id, id));
				if (data.coverUrl !== undefined && oldCoverUrl && oldCoverUrl !== data.coverUrl) {
					await deleteUnusedStorageMedia([oldCoverUrl]).catch(() => {});
				}
				if (notifyOnPublish) {
					try {
						await notifyNewChaptersInVolume(id);
					} catch (notifyError) {
						log.error('notifyNewChaptersInVolume failed', notifyError);
					}
				}
				return { success: true, volumeId: id, bookId };
			}

			await db.insert(volumes).values({
				id,
				bookId,
				volumeNumber,
				sortOrder,
				displayLabel,
				badgeLabel,
				title,
				description,
				coverUrl,
				coverWidth: volumeCoverMeta.width ?? null,
				coverHeight: volumeCoverMeta.height ?? null,
				blurhash: volumeCoverMeta.blurhash ?? null,
				status,
				published
			});
			return { success: true, volumeId: id, bookId };
		} catch (e) {
			if (uploaded && !uploaded.deduplicated) await deleteFromStorage(uploaded.url).catch(() => {});
			if (isUniqueViolation(e)) {
				return fail(400, { error: 'Том с таким ID или номером уже существует в этой книге' });
			}
			return fail(500, {
				error: 'Ошибка сохранения тома: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	chapterSave: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const idInput = text(form, 'id');
		const volumeId = text(form, 'volumeId');
		const chapterNumber = parseInteger(form.get('chapterNumber'));
		const parentChapterId = text(form, 'parentChapterId') || null;
		const requestedPartOrder = parseInteger(form.get('partOrder'));
		const title = text(form, 'title');
		const durationInput = parseNumber(form.get('durationSeconds'));
		const audioSizeBytesInput = parseOptionalSizeBytes(form.get('audioSizeBytes'));
		const telegramPostUrl = text(form, 'telegramPostUrl') || null;
		const audioUrlInput = text(form, 'audioUrl');
		const published = String(form.get('published') ?? 'false') === 'true';

		if (!volumeId) return fail(400, { error: 'Необходимо выбрать том' });
		if (!title) return fail(400, { error: 'Название главы обязательно' });
		if (title.length > 255) return fail(400, { error: 'Название главы длиннее 255 символов' });
		if (!Number.isInteger(chapterNumber) || chapterNumber < 0) {
			return fail(400, { error: 'Номер главы должен быть целым неотрицательным числом' });
		}
		if (telegramPostUrl) {
			if (telegramPostUrl.length > 1024) {
				return fail(400, { error: 'Ссылка на Telegram длиннее 1024 символов' });
			}
			if (!sanitizeHttpUrl(telegramPostUrl, { allowTg: true })) {
				return fail(400, {
					error: 'Ссылка на Telegram должна использовать протокол http, https или tg'
				});
			}
		}

		const [volumeRow] = await db
			.select({ id: volumes.id, bookId: volumes.bookId })
			.from(volumes)
			.where(eq(volumes.id, volumeId))
			.limit(1);
		if (!volumeRow) return fail(404, { error: 'Том не найден' });

		let partOrder = 1;
		if (parentChapterId) {
			if (!Number.isInteger(requestedPartOrder) || requestedPartOrder < 2) {
				return fail(400, { error: 'Для части укажите порядковый номер 2 или больше' });
			}
			const [parent] = await db
				.select({
					id: chapters.id,
					volumeId: chapters.volumeId,
					parentChapterId: chapters.parentChapterId
				})
				.from(chapters)
				.where(eq(chapters.id, parentChapterId))
				.limit(1);
			if (!parent || parent.volumeId !== volumeId) {
				return fail(400, { error: 'Родительская глава должна быть в этом же томе' });
			}
			if (idInput && parentChapterId === idInput) {
				return fail(400, { error: 'Глава не может быть частью самой себя' });
			}
			if (parent.parentChapterId) {
				return fail(400, { error: 'Нельзя вкладывать часть в другую часть' });
			}
			if (idInput) {
				const [child] = await db
					.select({ id: chapters.id })
					.from(chapters)
					.where(eq(chapters.parentChapterId, idInput))
					.limit(1);
				if (child) return fail(400, { error: 'Сначала отвяжите части от этой главы' });
			}
			const siblings = await db
				.select({ id: chapters.id, partOrder: chapters.partOrder })
				.from(chapters)
				.where(eq(chapters.parentChapterId, parentChapterId));
			if (siblings.some((item) => item.id !== idInput && item.partOrder === requestedPartOrder)) {
				return fail(400, { error: 'Этот порядок части уже занят' });
			}
			partOrder = requestedPartOrder;
		}

		const isUpdate = Boolean(idInput);
		let oldAudioUrl: string | null = null;
		let oldAudioSizeBytes: number | null = null;
		let wasPublished = false;
		if (isUpdate) {
			const [existing] = await db
				.select({
					audioUrl: chapters.audioUrl,
					audioSizeBytes: chapters.audioSizeBytes,
					published: chapters.published
				})
				.from(chapters)
				.where(eq(chapters.id, idInput))
				.limit(1);
			if (!existing) return fail(404, { error: 'Глава не найдена' });
			oldAudioUrl = existing.audioUrl;
			oldAudioSizeBytes = existing.audioSizeBytes;
			wasPublished = existing.published;
		}

		const uploaded = await uploadAudioFile(form.get('audioFile'));
		if (isUploadFailure(uploaded)) return fail(uploaded.status, { error: uploaded.error });

		const audioUrl = uploaded?.url || audioUrlInput || oldAudioUrl || '';
		if (!audioUrl) {
			return fail(400, { error: 'Необходимо загрузить аудиофайл или указать URL' });
		}
		if (audioUrl.length > 2048) {
			return fail(400, { error: 'URL аудио длиннее 2048 символов' });
		}

		const audioSizeBytes =
			uploaded?.size ??
			audioSizeBytesInput ??
			(audioUrl === oldAudioUrl ? oldAudioSizeBytes : null);

		const durationSeconds =
			Number.isFinite(durationInput) && durationInput >= 0
				? Math.min(durationInput, 2147483647)
				: 0;
		const id = isUpdate
			? idInput
			: volumeId + '_ch_' + chapterNumber + '_' + randomUUID().slice(0, 6);

		try {
			if (isUpdate) {
				await db
					.update(chapters)
					.set({
						volumeId,
						chapterNumber,
						parentChapterId,
						partOrder,
						title,
						audioUrl,
						audioSizeBytes,
						durationSeconds,
						telegramPostUrl,
						published
					})
					.where(eq(chapters.id, id));
				if (oldAudioUrl && oldAudioUrl !== audioUrl) {
					await removeAudioIfUnreferenced(oldAudioUrl);
				}
				if (published && !wasPublished) {
					try {
						await notifyNewChapters([id]);
					} catch (notifyError) {
						log.error('notifyNewChapters failed', notifyError);
					}
				}
				return { success: true, chapterId: id, bookId: volumeRow.bookId, volumeId };
			}

			await db.insert(chapters).values({
				id,
				volumeId,
				chapterNumber,
				parentChapterId,
				partOrder,
				title,
				audioUrl,
				audioSizeBytes,
				durationSeconds,
				telegramPostUrl,
				published
			});
			if (published) {
				try {
					await notifyNewChapters([id]);
				} catch (notifyError) {
					log.error('notifyNewChapters failed', notifyError);
				}
			}
			return { success: true, chapterId: id, bookId: volumeRow.bookId, volumeId };
		} catch (e) {
			if (uploaded && !uploaded.deduplicated) {
				await deleteFromStorage(uploaded.url).catch(() => {});
			}
			if (isUniqueViolation(e)) {
				return fail(400, { error: 'Глава с таким номером уже существует в этом томе' });
			}
			log.error('chapterSave failed', e);
			return fail(500, { error: 'Не удалось сохранить главу' });
		}
	},

	audioAdd: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const chapterId = text(form, 'chapterId');
		const versionId = text(form, 'versionId') || 'old';
		const title = text(form, 'title');
		const chapterStart = parseInteger(form.get('chapterStart'));
		const chapterEnd = parseInteger(form.get('chapterEnd'));
		const durationInput = parseNumber(form.get('durationSeconds'));
		const audioSizeBytesInput = parseOptionalSizeBytes(form.get('audioSizeBytes'));
		const audioUrlInput = text(form, 'audioUrl');
		const telegramPostUrl = text(form, 'telegramPostUrl') || null;

		if (!chapterId) return fail(400, { error: 'Выберите главу' });
		if (!VERSION_ID_PATTERN.test(versionId) || versionId === 'default') {
			return fail(400, { error: 'Некорректный вид версии' });
		}
		if (!title) return fail(400, { error: 'Название версии обязательно' });
		if (title.length > 255) return fail(400, { error: 'Название версии длиннее 255 символов' });
		if (telegramPostUrl) {
			if (telegramPostUrl.length > 1024) {
				return fail(400, { error: 'Ссылка на Telegram длиннее 1024 символов' });
			}
			if (!sanitizeHttpUrl(telegramPostUrl, { allowTg: true })) {
				return fail(400, {
					error: 'Ссылка на Telegram должна использовать протокол http, https или tg'
				});
			}
		}
		if (
			!Number.isInteger(chapterStart) ||
			!Number.isInteger(chapterEnd) ||
			chapterStart < 0 ||
			chapterEnd < chapterStart
		) {
			return fail(400, { error: 'Некорректный диапазон глав' });
		}

		const [chapter] = await db.select().from(chapters).where(eq(chapters.id, chapterId)).limit(1);
		if (!chapter) return fail(404, { error: 'Глава не найдена' });

		const uploaded = await uploadAudioFile(form.get('audioFile'));
		if (isUploadFailure(uploaded)) return fail(uploaded.status, { error: uploaded.error });
		const audioUrl = uploaded?.url || audioUrlInput || chapter.audioUrl;
		const audioSizeBytes =
			uploaded?.size ??
			audioSizeBytesInput ??
			(audioUrl === chapter.audioUrl ? chapter.audioSizeBytes : null);
		const duration =
			Number.isFinite(durationInput) && durationInput > 0
				? Math.min(durationInput, 2147483647)
				: chapter.durationSeconds;

		try {
			await ensureAudioVersion(versionId);
			await db.insert(chapterAudioVersions).values({
				id: chapter.id + ':' + versionId,
				chapterId: chapter.id,
				versionId,
				title,
				audioUrl,
				audioSizeBytes,
				durationSeconds: duration,
				telegramPostUrl,
				chapterStart,
				chapterEnd
			});
			return { success: true };
		} catch (e) {
			if (uploaded && !uploaded.deduplicated) {
				await deleteFromStorage(uploaded.url).catch(() => {});
			}
			if (isUniqueViolation(e)) {
				return fail(400, {
					error: 'У этой главы уже есть версия такого вида. Выберите другой вид версии.'
				});
			}
			return fail(500, {
				error: 'Ошибка сохранения версии: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	audioUpdate: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		const telegramPostUrl = text(form, 'telegramPostUrl') || null;
		if (!id) return fail(400, { error: 'Не указана версия' });
		if (telegramPostUrl) {
			if (telegramPostUrl.length > 1024) {
				return fail(400, { error: 'Ссылка на Telegram длиннее 1024 символов' });
			}
			if (!sanitizeHttpUrl(telegramPostUrl, { allowTg: true })) {
				return fail(400, {
					error: 'Ссылка на Telegram должна использовать протокол http, https или tg'
				});
			}
		}
		const [track] = await db
			.select({ id: chapterAudioVersions.id })
			.from(chapterAudioVersions)
			.where(eq(chapterAudioVersions.id, id))
			.limit(1);
		if (!track) return fail(404, { error: 'Версия не найдена' });
		await db
			.update(chapterAudioVersions)
			.set({ telegramPostUrl })
			.where(eq(chapterAudioVersions.id, id));
		return { success: true };
	},

	audioPromote: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		if (!id) return fail(400, { error: 'Не указана версия' });

		const errorResult = await db.transaction(async (tx) => {
			const [track] = await tx
				.select()
				.from(chapterAudioVersions)
				.where(eq(chapterAudioVersions.id, id))
				.limit(1);
			if (!track) return { status: 404 as const, error: 'Версия не найдена' };
			if (track.chapterStart !== track.chapterEnd) {
				return { status: 400 as const, error: 'Нельзя сделать основной объединённую версию' };
			}

			const [chapter] = await tx
				.select()
				.from(chapters)
				.where(eq(chapters.id, track.chapterId))
				.limit(1);
			if (!chapter) return { status: 404 as const, error: 'Глава не найдена' };
			if (track.audioUrl === chapter.audioUrl) {
				return { status: 400 as const, error: 'Эта версия уже совпадает с текущей озвучкой' };
			}

			await tx
				.update(chapters)
				.set({
					audioUrl: track.audioUrl,
					audioSizeBytes: track.audioSizeBytes,
					durationSeconds: track.durationSeconds,
					telegramPostUrl: track.telegramPostUrl
				})
				.where(eq(chapters.id, chapter.id));
			await tx
				.update(chapterAudioVersions)
				.set({
					audioUrl: chapter.audioUrl,
					audioSizeBytes: chapter.audioSizeBytes,
					durationSeconds: chapter.durationSeconds,
					title: chapter.title,
					chapterStart: chapter.chapterNumber,
					chapterEnd: chapter.chapterNumber,
					telegramPostUrl: chapter.telegramPostUrl
				})
				.where(eq(chapterAudioVersions.id, track.id));
			return null;
		});
		if (errorResult) return fail(errorResult.status, { error: errorResult.error });
		return { success: true };
	},

	audioDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		if (!id) return fail(400, { error: 'Не указана версия' });
		const [track] = await db
			.select()
			.from(chapterAudioVersions)
			.where(eq(chapterAudioVersions.id, id))
			.limit(1);
		if (!track) return fail(404, { error: 'Версия не найдена' });
		await db.delete(chapterAudioVersions).where(eq(chapterAudioVersions.id, id));
		await removeAudioIfUnreferenced(track.audioUrl);
		return { success: true };
	},

	illustrationSave: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const idInput = text(form, 'id');
		const volumeId = text(form, 'volumeId');
		const caption = text(form, 'caption') || null;
		const sortOrderInput = parseInteger(form.get('sortOrder'));
		const suppliedImageUrl = text(form, 'imageUrl') || null;

		if (!volumeId) return fail(400, { error: 'Необходимо выбрать том' });
		if (caption && caption.length > 255)
			return fail(400, { error: 'Подпись длиннее 255 символов' });
		const [volumeRow] = await db
			.select({ id: volumes.id })
			.from(volumes)
			.where(eq(volumes.id, volumeId))
			.limit(1);
		if (!volumeRow) return fail(404, { error: 'Том не найден' });

		const isUpdate = Boolean(idInput);
		let oldImageUrl: string | null = null;
		let existingSortOrder: number | null = null;
		if (isUpdate) {
			const [existing] = await db
				.select({ imageUrl: illustrations.imageUrl, sortOrder: illustrations.sortOrder })
				.from(illustrations)
				.where(eq(illustrations.id, idInput))
				.limit(1);
			if (!existing) return fail(404, { error: 'Иллюстрация не найдена' });
			oldImageUrl = existing.imageUrl;
			existingSortOrder = existing.sortOrder;
		}

		const uploaded = await uploadImageFile(form.get('imageFile'), 'illustrations', volumeId, {
			volumeId,
			uploadedBy: locals.user?.id ?? null
		});
		if (isUploadFailure(uploaded)) return fail(uploaded.status, { error: uploaded.error });
		const imageUrl = uploaded?.url || suppliedImageUrl || oldImageUrl || '';
		if (!imageUrl) return fail(400, { error: 'Необходимо прикрепить изображение или указать URL' });
		const illMeta = uploaded
			? { blurhash: uploaded.blurhash }
			: await backfillAssetMetadataForUrl(imageUrl, {});

		const sortOrder = Number.isInteger(sortOrderInput) ? sortOrderInput : (existingSortOrder ?? 0);
		const id = isUpdate ? idInput : 'ill_' + volumeId + '_' + randomUUID().slice(0, 8);

		const hasTimingsPayload = form.has('timings');
		const rawTimings: unknown = (() => {
			if (!hasTimingsPayload) return [];
			try {
				return JSON.parse(String(form.get('timings') ?? '[]'));
			} catch {
				return [];
			}
		})();
		const timingRows: Array<{
			illustrationId: string;
			chapterId: string;
			showAtSeconds: number;
			sortOrder: number;
		}> = [];
		if (hasTimingsPayload && Array.isArray(rawTimings)) {
			const chapterRows = await db
				.select({ id: chapters.id, durationSeconds: chapters.durationSeconds })
				.from(chapters)
				.where(eq(chapters.volumeId, volumeId));
			const chapterById = new Map(chapterRows.map((chapter) => [chapter.id, chapter]));
			const seen = new Set<string>();
			for (const item of rawTimings.slice(0, 50)) {
				if (!item || typeof item !== 'object') continue;
				const row = item as { chapterId?: unknown; showAtSeconds?: unknown };
				const chapterId = String(row.chapterId ?? '').trim();
				const chapter = chapterById.get(chapterId);
				if (!chapter || seen.has(chapterId)) continue;
				seen.add(chapterId);
				const seconds = Number(row.showAtSeconds);
				timingRows.push({
					illustrationId: id,
					chapterId,
					showAtSeconds: Math.max(
						0,
						Math.min(chapter.durationSeconds, Number.isFinite(seconds) ? seconds : 0)
					),
					sortOrder: timingRows.length
				});
			}
		}

		try {
			await db.transaction(async (tx) => {
				if (isUpdate) {
					const data: Partial<typeof illustrations.$inferInsert> = {
						volumeId,
						caption,
						sortOrder,
						imageUrl
					};
					if (illMeta.blurhash) data.blurhash = illMeta.blurhash;
					await tx.update(illustrations).set(data).where(eq(illustrations.id, id));

					// Preserve existing chapter_moments UUIDs: only sync default timings if explicitly provided.
					if (hasTimingsPayload) {
						const existingMoments = await tx
							.select()
							.from(chapterMoments)
							.where(
								and(eq(chapterMoments.illustrationId, id), eq(chapterMoments.versionId, 'default'))
							);
						const existingByChapter = new Map(existingMoments.map((m) => [m.chapterId, m]));
						const nextChapterIds = new Set(timingRows.map((r) => r.chapterId));
						for (const prev of existingMoments) {
							if (!nextChapterIds.has(prev.chapterId)) {
								await tx.delete(chapterMoments).where(eq(chapterMoments.id, prev.id));
							}
						}
						for (const row of timingRows) {
							const match = existingByChapter.get(row.chapterId);
							if (match) {
								await tx
									.update(chapterMoments)
									.set({
										timestampSeconds: row.showAtSeconds,
										sortOrder: row.sortOrder,
										updatedAt: new Date()
									})
									.where(eq(chapterMoments.id, match.id));
							} else {
								await tx.insert(chapterMoments).values({
									chapterId: row.chapterId,
									versionId: 'default',
									title: caption || 'Иллюстрация',
									timestampSeconds: row.showAtSeconds,
									illustrationId: id,
									sortOrder: row.sortOrder,
									createdBy: locals.user?.id ?? null
								});
							}
						}
					}
					return;
				}

				await tx.insert(illustrations).values({
					id,
					volumeId,
					imageUrl,
					blurhash: illMeta.blurhash ?? null,
					caption,
					sortOrder
				});
				if (timingRows.length) {
					await tx.insert(chapterMoments).values(
						timingRows.map((row) => ({
							chapterId: row.chapterId,
							versionId: 'default',
							title: caption || 'Иллюстрация',
							timestampSeconds: row.showAtSeconds,
							illustrationId: id,
							sortOrder: row.sortOrder,
							createdBy: locals.user?.id ?? null
						}))
					);
				}
			});
			if (isUpdate && oldImageUrl && oldImageUrl !== imageUrl) {
				await deleteUnusedStorageMedia([oldImageUrl]).catch(() => {});
			}
			return { success: true, illustrationId: id };
		} catch (e) {
			if (uploaded && !uploaded.deduplicated) await deleteFromStorage(uploaded.url).catch(() => {});
			return fail(500, {
				error: 'Ошибка сохранения иллюстрации: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	illustrationBulkSave: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const volumeId = text(form, 'volumeId');
		if (!volumeId) return fail(400, { error: 'Необходимо выбрать том' });
		let parsed: unknown;
		try {
			parsed = JSON.parse(text(form, 'items') || '[]');
		} catch {
			return fail(400, { error: 'Некорректный список файлов' });
		}
		const items = Array.isArray(parsed) ? parsed.slice(0, 80) : [];
		const prepared: Array<{ url: string; caption: string | null }> = [];
		for (const item of items) {
			if (!item || typeof item !== 'object') continue;
			const row = item as { url?: unknown; caption?: unknown };
			const url = typeof row.url === 'string' ? row.url.trim() : '';
			if (
				!url.startsWith('/api/media/') &&
				!url.startsWith('/uploads/') &&
				!/^https?:\/\//.test(url)
			) {
				continue;
			}
			const caption = typeof row.caption === 'string' ? row.caption.trim().slice(0, 255) : '';
			prepared.push({ url: url.slice(0, 1024), caption: caption || null });
		}
		if (!prepared.length) return fail(400, { error: 'Не выбрано ни одного изображения' });
		const [volumeRow] = await db
			.select({ id: volumes.id })
			.from(volumes)
			.where(eq(volumes.id, volumeId))
			.limit(1);
		if (!volumeRow) return fail(404, { error: 'Том не найден' });
		const [last] = await db
			.select({ sortOrder: max(illustrations.sortOrder) })
			.from(illustrations)
			.where(eq(illustrations.volumeId, volumeId));
		const start = Number(last?.sortOrder ?? -1) + 1;
		const values = await Promise.all(
			prepared.map(async (item, index) => {
				const meta = await backfillAssetMetadataForUrl(item.url, {});
				return {
					id: 'ill_' + volumeId + '_' + randomUUID().slice(0, 8),
					volumeId,
					imageUrl: item.url,
					blurhash: meta.blurhash ?? null,
					caption: item.caption,
					sortOrder: start + index
				};
			})
		);
		await db.insert(illustrations).values(values);
		return { success: true, count: values.length };
	},

	illustrationMove: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		const direction = text(form, 'direction');
		if (!id || (direction !== 'up' && direction !== 'down')) {
			return fail(400, { error: 'Некорректный запрос' });
		}

		const [current] = await db
			.select()
			.from(illustrations)
			.where(eq(illustrations.id, id))
			.limit(1);
		if (!current) return fail(404, { error: 'Иллюстрация не найдена' });

		const rows = await db
			.select({ id: illustrations.id })
			.from(illustrations)
			.where(eq(illustrations.volumeId, current.volumeId))
			.orderBy(asc(illustrations.sortOrder), asc(illustrations.createdAt), asc(illustrations.id));
		const index = rows.findIndex((row) => row.id === id);
		const targetIndex = direction === 'up' ? index - 1 : index + 1;
		if (index === -1 || targetIndex < 0 || targetIndex >= rows.length) return { success: true };

		const swapped = [...rows];
		const temp = swapped[index];
		swapped[index] = swapped[targetIndex];
		swapped[targetIndex] = temp;
		await db.transaction(async (tx) => {
			for (const [order, row] of swapped.entries()) {
				await tx
					.update(illustrations)
					.set({ sortOrder: order })
					.where(eq(illustrations.id, row.id));
			}
		});
		return { success: true };
	},

	illustrationReorder: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const volumeId = text(form, 'volumeId');
		const submitted: unknown = (() => {
			try {
				return JSON.parse(String(form.get('order') ?? '[]'));
			} catch {
				return [];
			}
		})();
		if (!volumeId || !Array.isArray(submitted)) {
			return fail(400, { error: 'Некорректный запрос' });
		}

		const rows = await db
			.select({ id: illustrations.id })
			.from(illustrations)
			.where(eq(illustrations.volumeId, volumeId))
			.orderBy(asc(illustrations.sortOrder), asc(illustrations.createdAt), asc(illustrations.id));
		const timedRows = await db
			.select({ illustrationId: chapterMoments.illustrationId })
			.from(chapterMoments)
			.innerJoin(chapters, eq(chapterMoments.chapterId, chapters.id))
			.where(and(eq(chapters.volumeId, volumeId), isNotNull(chapterMoments.illustrationId)));
		const timedIds = new Set(timedRows.map((row) => row.illustrationId).filter(Boolean));
		const editableIds = rows.map((row) => row.id).filter((id) => !timedIds.has(id));
		const editableSet = new Set(editableIds);
		const ordered = submitted
			.map((value) => String(value))
			.filter((id, index, list) => editableSet.has(id) && list.indexOf(id) === index);
		const orderedSet = new Set(ordered);
		const firstIndex = editableIds.findIndex((id) => orderedSet.has(id));
		const insertAt = firstIndex === -1 ? editableIds.length : firstIndex;
		const finalOrder = [
			...editableIds.slice(0, insertAt).filter((id) => !orderedSet.has(id)),
			...ordered,
			...editableIds.slice(insertAt).filter((id) => !orderedSet.has(id))
		];

		await db.transaction(async (tx) => {
			for (const [order, id] of finalOrder.entries()) {
				await tx.update(illustrations).set({ sortOrder: order }).where(eq(illustrations.id, id));
			}
		});
		return { success: true };
	},

	bookDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		if (!id) return fail(400, { error: 'ID обязателен' });
		try {
			// R2 objects are intentionally preserved when a book is deleted.
			await db.delete(books).where(eq(books.id, id));
			return { success: true };
		} catch (e) {
			return fail(500, {
				error: 'Ошибка удаления книги: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	volumeDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		const deleteFiles = form.get('deleteFiles') === 'true';
		if (!id) return fail(400, { error: 'ID обязателен' });
		try {
			let candidateUrls: string[] = [];
			if (deleteFiles) {
				const [volumeRows, chapterRows, illustrationRows] = await Promise.all([
					db.select({ coverUrl: volumes.coverUrl }).from(volumes).where(eq(volumes.id, id)),
					db
						.select({ id: chapters.id, audioUrl: chapters.audioUrl })
						.from(chapters)
						.where(eq(chapters.volumeId, id)),
					db
						.select({ imageUrl: illustrations.imageUrl })
						.from(illustrations)
						.where(eq(illustrations.volumeId, id))
				]);
				const chapterIds = chapterRows.map((row) => row.id);
				const versionRows = chapterIds.length
					? await db
							.select({ audioUrl: chapterAudioVersions.audioUrl })
							.from(chapterAudioVersions)
							.where(inArray(chapterAudioVersions.chapterId, chapterIds))
					: [];
				candidateUrls = collectUniqueMediaUrls([
					...volumeRows.map((row) => row.coverUrl),
					...chapterRows.map((row) => row.audioUrl),
					...versionRows.map((row) => row.audioUrl),
					...illustrationRows.map((row) => row.imageUrl)
				]);
			}

			await db.delete(volumes).where(eq(volumes.id, id));
			if (deleteFiles && candidateUrls.length > 0) {
				await removeUnreferencedMedia(candidateUrls);
			}
			return { success: true };
		} catch (e) {
			return fail(500, {
				error: 'Ошибка удаления тома: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	chapterDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		const deleteFiles = form.get('deleteFiles') === 'true';
		if (!id) return fail(400, { error: 'ID обязателен' });
		try {
			let candidateUrls: string[] = [];
			if (deleteFiles) {
				const [chapterRows, versionRows] = await Promise.all([
					db.select({ audioUrl: chapters.audioUrl }).from(chapters).where(eq(chapters.id, id)),
					db
						.select({ audioUrl: chapterAudioVersions.audioUrl })
						.from(chapterAudioVersions)
						.where(eq(chapterAudioVersions.chapterId, id))
				]);
				candidateUrls = collectUniqueMediaUrls([
					...chapterRows.map((row) => row.audioUrl),
					...versionRows.map((row) => row.audioUrl)
				]);
			}

			await db
				.update(chapters)
				.set({ parentChapterId: null })
				.where(eq(chapters.parentChapterId, id));
			await db.delete(chapters).where(eq(chapters.id, id));
			if (deleteFiles && candidateUrls.length > 0) {
				await removeUnreferencedMedia(candidateUrls);
			}
			return { success: true };
		} catch (e) {
			return fail(500, {
				error: 'Ошибка удаления главы: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	illustrationDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		if (!id) return fail(400, { error: 'ID обязателен' });
		try {
			const [row] = await db
				.select({ imageUrl: illustrations.imageUrl })
				.from(illustrations)
				.where(eq(illustrations.id, id))
				.limit(1);
			await db.delete(illustrations).where(eq(illustrations.id, id));
			if (row?.imageUrl) await deleteUnusedStorageMedia([row.imageUrl]).catch(() => {});
			return { success: true };
		} catch (e) {
			return fail(500, {
				error: 'Ошибка удаления иллюстрации: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	momentSave: async ({ request, locals }) => {
		const admin = requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		const chapterId = text(form, 'chapterId');
		const versionId = normalizeVersionId(text(form, 'versionId') || 'default');
		const title = text(form, 'title').slice(0, 255);
		const illustrationId = text(form, 'illustrationId') || null;
		const rawTime = Number(form.get('timestampSeconds'));

		if (!chapterId) return fail(400, { error: 'Выберите главу' });
		if (!title) return fail(400, { error: 'Укажите название момента' });
		if (!Number.isFinite(rawTime) || rawTime < 0) {
			return fail(400, { error: 'Укажите корректный таймкод' });
		}

		const [chapter] = await db
			.select({
				id: chapters.id,
				volumeId: chapters.volumeId,
				durationSeconds: chapters.durationSeconds
			})
			.from(chapters)
			.where(eq(chapters.id, chapterId))
			.limit(1);
		if (!chapter) return fail(404, { error: 'Глава не найдена' });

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
			if (ver && ver.durationSeconds > 0) maxDuration = ver.durationSeconds;
		}
		const timestampSeconds = Math.max(
			0,
			maxDuration > 0 ? Math.min(Math.round(rawTime), Math.ceil(maxDuration)) : Math.round(rawTime)
		);

		if (illustrationId) {
			const [ill] = await db
				.select({ id: illustrations.id, volumeId: illustrations.volumeId })
				.from(illustrations)
				.where(eq(illustrations.id, illustrationId))
				.limit(1);
			if (!ill || ill.volumeId !== chapter.volumeId) {
				return fail(400, { error: 'Иллюстрация не принадлежит этому тому' });
			}
		}

		try {
			if (id) {
				const [updated] = await db
					.update(chapterMoments)
					.set({
						title,
						timestampSeconds,
						illustrationId,
						versionId,
						updatedAt: new Date()
					})
					.where(and(eq(chapterMoments.id, id), eq(chapterMoments.chapterId, chapterId)))
					.returning({ id: chapterMoments.id });
				if (!updated) return fail(404, { error: 'Момент не найден' });
				return { success: true, momentId: updated.id };
			}

			const [inserted] = await db
				.insert(chapterMoments)
				.values({
					chapterId,
					versionId,
					title,
					timestampSeconds,
					illustrationId,
					sortOrder: 0,
					createdBy: admin.id
				})
				.returning({ id: chapterMoments.id });
			return { success: true, momentId: inserted.id };
		} catch (e) {
			return fail(500, {
				error: 'Ошибка сохранения момента: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	},

	momentDelete: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		const id = text(form, 'id');
		if (!id) return fail(400, { error: 'ID момента обязателен' });
		try {
			await db.delete(chapterMoments).where(eq(chapterMoments.id, id));
			return { success: true };
		} catch (e) {
			return fail(500, {
				error: 'Ошибка удаления момента: ' + (e instanceof Error ? e.message : String(e))
			});
		}
	}
};
