import {
	and,
	asc,
	desc,
	eq,
	exists,
	ilike,
	notExists,
	or,
	sql,
	type SQL,
	type SQLWrapper
} from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	bookmarks,
	books,
	chapterMoments,
	chapters,
	illustrations,
	listeningProgress,
	volumes
} from '$lib/server/db';
import { loadSitePages, type SitePageKey } from '$lib/server/site-content';
import { strings } from '$lib/shared/constants';
import { formatDuration, formatVolumeLabel } from '$lib/shared/lib/utils';
import {
	SEARCH_GROUP_LIMIT,
	searchLikePattern,
	searchMatchesText,
	escapeSearchLike,
	searchSnippet,
	type SearchGroupKey,
	type SearchResponse,
	type SearchResultGroup,
	type SearchResultItem
} from '$lib/shared/lib/search';
import { searchStaticGroups } from '$lib/shared/lib/search-index';
import { searchTextGroups } from '$lib/server/search-text';

export interface SiteSearchViewer {
	userId: string | null;
	isAdmin: boolean;
	donorsVisible: boolean;
	includeSpoilers?: boolean;
}

/** ILIKE without lower(): works with Cyrillic collations and is still index-friendly for title prefix hits. */
function relevanceSql(column: SQLWrapper, query: string): SQL {
	const exact = escapeSearchLike(query);
	return sql`case when ${column} ilike ${exact} then 0 when ${column} ilike ${exact + '%'} then 1 else 2 end`;
}

/**
 * A volume illustration is revealable when it has no visible chapter timings (volume art),
 * or the signed-in listener has reached the timing / completed the chapter.
 * Mirrors `isIllustrationTimingLocked` (entities/volume/illustration-lock.ts).
 * Unpublished chapters do not create timings — the volume page ignores them as well.
 */
function canRevealIllustrationSql(userId: string | null): SQL {
	const visibleTimings = db
		.select({ one: sql`1` })
		.from(chapterMoments)
		.innerJoin(chapters, eq(chapters.id, chapterMoments.chapterId))
		.where(
			and(
				eq(chapterMoments.illustrationId, illustrations.id),
				eq(chapters.published, true),
				eq(chapters.volumeId, illustrations.volumeId)
			)
		);
	const noTimings = notExists(visibleTimings);
	if (!userId) return noTimings;

	const revealed = db
		.select({ one: sql`1` })
		.from(chapterMoments)
		.innerJoin(chapters, eq(chapters.id, chapterMoments.chapterId))
		.innerJoin(
			listeningProgress,
			and(
				eq(listeningProgress.chapterId, chapterMoments.chapterId),
				eq(listeningProgress.userId, userId)
			)
		)
		.where(
			and(
				eq(chapterMoments.illustrationId, illustrations.id),
				eq(chapters.published, true),
				eq(chapters.volumeId, illustrations.volumeId),
				sql`(coalesce(${listeningProgress.isCompleted}, false) or (${chapterMoments.timestampSeconds} <= 0 and ${listeningProgress.progressSeconds} > 0) or (${chapterMoments.timestampSeconds} > 0 and ${listeningProgress.progressSeconds} >= ${chapterMoments.timestampSeconds}))`
			)
		);
	return or(noTimings, exists(revealed))!;
}

function bookHref(bookId: string): string {
	return `/books/${encodeURIComponent(bookId)}`;
}

function volumeHref(bookId: string, volumeId: string): string {
	return `/books/${encodeURIComponent(bookId)}/${encodeURIComponent(volumeId)}`;
}

export async function searchSite(query: string, viewer: SiteSearchViewer): Promise<SearchResponse> {
	const q = query;
	const pattern = searchLikePattern(q);
	const limit = SEARCH_GROUP_LIMIT;

	const [bookRows, volumeRows, chapterRows, illustrationRows, sitePages, bookmarkRows] =
		await Promise.all([
			db
				.select({
					id: books.id,
					title: books.title,
					description: books.description,
					coverUrl: books.coverUrl,
					blurhash: books.blurhash
				})
				.from(books)
				.where(ilike(books.title, pattern))
				.orderBy(relevanceSql(books.title, q), asc(books.title))
				.limit(limit),
			db
				.select({
					id: volumes.id,
					title: volumes.title,
					volumeNumber: volumes.volumeNumber,
					displayLabel: volumes.displayLabel,
					bookId: books.id,
					bookTitle: books.title,
					coverUrl: volumes.coverUrl,
					blurhash: volumes.blurhash
				})
				.from(volumes)
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(
					and(
						eq(volumes.published, true),
						or(
							ilike(volumes.title, pattern),
							ilike(volumes.displayLabel, pattern),
							ilike(volumes.badgeLabel, pattern)
						)
					)
				)
				.orderBy(relevanceSql(volumes.title, q), asc(volumes.title))
				.limit(limit),
			db
				.select({
					id: chapters.id,
					title: chapters.title,
					chapterNumber: chapters.chapterNumber,
					volumeId: volumes.id,
					volumeNumber: volumes.volumeNumber,
					displayLabel: volumes.displayLabel,
					bookId: books.id,
					bookTitle: books.title,
					coverUrl: volumes.coverUrl,
					blurhash: volumes.blurhash
				})
				.from(chapters)
				.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(
					and(
						eq(chapters.published, true),
						eq(volumes.published, true),
						ilike(chapters.title, pattern)
					)
				)
				.orderBy(relevanceSql(chapters.title, q), asc(chapters.title))
				.limit(limit),
			db
				.select({
					id: illustrations.id,
					caption: illustrations.caption,
					imageUrl: illustrations.imageUrl,
					blurhash: illustrations.blurhash,
					volumeId: volumes.id,
					volumeNumber: volumes.volumeNumber,
					displayLabel: volumes.displayLabel,
					bookId: books.id,
					bookTitle: books.title
				})
				.from(illustrations)
				.innerJoin(volumes, eq(illustrations.volumeId, volumes.id))
				.innerJoin(books, eq(volumes.bookId, books.id))
				.where(
					and(
						eq(volumes.published, true),
						ilike(illustrations.caption, pattern),
						viewer.includeSpoilers ? undefined : canRevealIllustrationSql(viewer.userId)
					)
				)
				.orderBy(
					relevanceSql(sql`coalesce(${illustrations.caption}, '')`, q),
					asc(illustrations.caption),
					asc(illustrations.sortOrder)
				)
				.limit(limit),
			loadSitePages(),
			viewer.userId
				? db
						.select({
							id: bookmarks.id,
							note: bookmarks.note,
							chapterId: chapters.id,
							chapterTitle: chapters.title,
							chapterNumber: chapters.chapterNumber,
							volumeId: volumes.id,
							volumeTitle: volumes.title,
							bookId: books.id,
							bookTitle: books.title,
							versionId: bookmarks.versionId,
							timestampSeconds: bookmarks.timestampSeconds,
							endTimestampSeconds: bookmarks.endTimestampSeconds,
							broadcastId: bookmarks.broadcastId,
							createdAt: bookmarks.createdAt
						})
						.from(bookmarks)
						.innerJoin(chapters, eq(bookmarks.chapterId, chapters.id))
						.innerJoin(volumes, eq(chapters.volumeId, volumes.id))
						.innerJoin(books, eq(volumes.bookId, books.id))
						.where(
							and(
								eq(bookmarks.userId, viewer.userId),
								or(
									ilike(bookmarks.note, pattern),
									ilike(chapters.title, pattern),
									ilike(volumes.title, pattern),
									ilike(books.title, pattern)
								),
								viewer.isAdmin
									? undefined
									: and(eq(chapters.published, true), eq(volumes.published, true))
							)
						)
						.orderBy(
							relevanceSql(sql`coalesce(${bookmarks.note}, '')`, q),
							desc(bookmarks.createdAt)
						)
						.limit(limit)
				: Promise.resolve([])
		]);

	const bookItems: SearchResultItem[] = bookRows.map((row) => ({
		id: row.id,
		title: row.title,
		subtitle: searchSnippet(row.description, 120) || strings.search.bookKind,
		href: bookHref(row.id),
		imageUrl: row.coverUrl,
		blurhash: row.blurhash
	}));

	const volumeItems: SearchResultItem[] = volumeRows.map((row) => {
		const label = formatVolumeLabel(row);
		return {
			id: row.id,
			title: row.title,
			subtitle: [label, row.bookTitle].filter(Boolean).join(' · '),
			href: volumeHref(row.bookId, row.id),
			imageUrl: row.coverUrl,
			blurhash: row.blurhash
		};
	});

	const chapterItems: SearchResultItem[] = chapterRows.map((row) => {
		const label = formatVolumeLabel(row);
		return {
			id: row.id,
			title: row.title,
			subtitle: [strings.search.chapterPrefix(row.chapterNumber), label, row.bookTitle]
				.filter(Boolean)
				.join(' · '),
			href: `${volumeHref(row.bookId, row.volumeId)}?chapter=${encodeURIComponent(row.id)}`,
			imageUrl: row.coverUrl,
			blurhash: row.blurhash
		};
	});

	const illustrationItems: SearchResultItem[] = illustrationRows.map((row) => {
		const label = formatVolumeLabel(row);
		const caption = row.caption?.trim() ?? '';
		return {
			id: row.id,
			title: caption || strings.search.illustrationKind,
			subtitle: [strings.search.illustrationKind, label, row.bookTitle].filter(Boolean).join(' · '),
			href: `${volumeHref(row.bookId, row.volumeId)}?tab=illustrations`,
			imageUrl: row.imageUrl,
			blurhash: row.blurhash
		};
	});

	const bookmarkItems: SearchResultItem[] = bookmarkRows.map((row) => {
		const note = row.note?.trim() ?? '';
		const time = formatDuration(row.timestampSeconds);
		return {
			id: 'bookmark-' + row.id,
			title: note || row.chapterTitle || strings.search.bookmarkKind,
			subtitle: [strings.search.bookmarkKind, row.chapterTitle, row.bookTitle, time]
				.filter(Boolean)
				.join(' · '),
			href: '/bookmarks',
			anchor: 'bookmark-' + row.id
		};
	});

	const dbPageItems: SearchResultItem[] = (Object.keys(sitePages) as SitePageKey[])
		.map((key) => sitePages[key])
		.filter((page) => searchMatchesText([page.title, page.intro, page.content].join(' '), q))
		.slice(0, limit)
		.map((page) => ({
			id: `page-${page.key}`,
			title: page.title,
			subtitle:
				searchSnippet(page.intro, 120) ||
				searchSnippet(page.content, 120) ||
				strings.search.pageKind,
			href: `/${page.key}`
		}));

	const staticGroups = searchStaticGroups(q, {
		signedIn: viewer.userId !== null,
		isAdmin: viewer.isAdmin,
		donorsVisible: viewer.donorsVisible
	});
	const staticByKey = new Map<SearchGroupKey, SearchResultItem[]>();
	for (const group of staticGroups) staticByKey.set(group.key, group.items);

	const groups: SearchResultGroup[] = [];
	const addGroup = (key: SearchGroupKey, items: SearchResultItem[]) => {
		if (items.length > 0) groups.push({ key, items });
	};
	addGroup('books', bookItems);
	addGroup('volumes', volumeItems);
	addGroup('chapters', chapterItems);
	addGroup('illustrations', illustrationItems);
	addGroup('bookmarks', bookmarkItems);
	addGroup('pages', [...dbPageItems, ...(staticByKey.get('pages') ?? [])].slice(0, limit));
	addGroup('menu', staticByKey.get('menu') ?? []);
	addGroup('settings', staticByKey.get('settings') ?? []);
	for (const group of searchTextGroups(q, {
		signedIn: viewer.userId !== null,
		isAdmin: viewer.isAdmin
	}))
		addGroup(group.key, group.items);

	const total = groups.reduce((sum, group) => sum + group.items.length, 0);
	return { query: q, total, groups, spoilers: Boolean(viewer.includeSpoilers) };
}
