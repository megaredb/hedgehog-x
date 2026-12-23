import { and, asc, count, desc, eq, gte, ilike, lt, or, type SQL } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { books, chapters, illustrations, momentSubmissions, volumes } from '$lib/server/db/schema';
import { buildShareUrl } from '$lib/shared/lib/share';
import {
	DEFAULT_MOMENT_PROPOSALS_QUERY,
	type MomentProposalAction,
	type MomentProposalStatus,
	type MomentProposalsQuery,
	moscowDayEndExclusive,
	moscowDayStart
} from '$lib/entities/moment/proposals-query';

export interface MomentProposalIllustration {
	id: string;
	imageUrl: string;
	blurhash: string | null;
	caption: string | null;
}

export interface UserMomentProposal {
	id: string;
	title: string;
	note: string | null;
	timestampSeconds: number;
	status: MomentProposalStatus;
	action: MomentProposalAction;
	targetMomentId: string | null;
	reviewComment: string | null;
	createdAt: string;
	reviewedAt: string | null;
	versionId: string;
	chapterId: string;
	chapterTitle: string;
	chapterNumber: number;
	volumeId: string;
	volumeTitle: string;
	bookId: string;
	bookTitle: string;
	illustration: MomentProposalIllustration | null;
	href: string | null;
}

export interface UserMomentProposalsResult {
	items: UserMomentProposal[];
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
}

function normalizeStatus(status: string): MomentProposalStatus {
	if (status === 'approved' || status === 'rejected') return status;
	return 'pending';
}

function normalizeAction(action: string): MomentProposalAction {
	return action === 'update' ? 'update' : 'create';
}

/** Total number of moment proposals owned by the user (for the profile link badge). */
export async function countUserMomentProposals(userId: string): Promise<number> {
	const [row] = await db
		.select({ total: count() })
		.from(momentSubmissions)
		.where(eq(momentSubmissions.userId, userId));
	return Number(row?.total ?? 0);
}

/**
 * Filtered, sorted and paginated own moment submissions for /profile/moments.
 * The query is always scoped by the authenticated user's id passed by the server.
 */
export async function getUserMomentProposals(
	userId: string,
	query: MomentProposalsQuery = { ...DEFAULT_MOMENT_PROPOSALS_QUERY }
): Promise<UserMomentProposalsResult> {
	const conditions: SQL[] = [eq(momentSubmissions.userId, userId)];

	if (query.q) {
		const pattern = `%${query.q}%`;
		conditions.push(
			or(
				ilike(momentSubmissions.title, pattern),
				ilike(momentSubmissions.note, pattern),
				ilike(chapters.title, pattern),
				ilike(books.title, pattern),
				ilike(volumes.title, pattern)
			)!
		);
	}
	if (query.status !== 'all') conditions.push(eq(momentSubmissions.status, query.status));
	if (query.action !== 'all') conditions.push(eq(momentSubmissions.action, query.action));

	const createdFrom = moscowDayStart(query.createdFrom);
	const createdToExclusive = moscowDayEndExclusive(query.createdTo);
	if (createdFrom) conditions.push(gte(momentSubmissions.createdAt, createdFrom));
	if (createdToExclusive) conditions.push(lt(momentSubmissions.createdAt, createdToExclusive));

	const orderBy: SQL[] =
		query.sort === 'oldest'
			? [asc(momentSubmissions.createdAt), asc(momentSubmissions.id)]
			: query.sort === 'time-asc'
				? [
						asc(momentSubmissions.timestampSeconds),
						desc(momentSubmissions.createdAt),
						desc(momentSubmissions.id)
					]
				: query.sort === 'time-desc'
					? [
							desc(momentSubmissions.timestampSeconds),
							desc(momentSubmissions.createdAt),
							desc(momentSubmissions.id)
						]
					: [desc(momentSubmissions.createdAt), desc(momentSubmissions.id)];

	const [countRow] = await db
		.select({ total: count() })
		.from(momentSubmissions)
		.innerJoin(chapters, eq(chapters.id, momentSubmissions.chapterId))
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.where(and(...conditions));
	const total = Number(countRow?.total ?? 0);
	const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
	const page = Math.min(Math.max(1, query.page), totalPages);
	const offset = (page - 1) * query.pageSize;

	if (total === 0) {
		return { items: [], total, page: 1, pageSize: query.pageSize, totalPages: 1 };
	}

	// Update submissions may share the same targetMomentId (the column is not
	// unique), so rows stay keyed by submission id and targetMomentId is not
	// joined or grouped here; every submission gets its own result row.
	const rows = await db
		.select({
			id: momentSubmissions.id,
			title: momentSubmissions.title,
			note: momentSubmissions.note,
			timestampSeconds: momentSubmissions.timestampSeconds,
			status: momentSubmissions.status,
			action: momentSubmissions.action,
			targetMomentId: momentSubmissions.targetMomentId,
			reviewComment: momentSubmissions.reviewComment,
			createdAt: momentSubmissions.createdAt,
			reviewedAt: momentSubmissions.reviewedAt,
			versionId: momentSubmissions.versionId,
			chapterId: momentSubmissions.chapterId,
			chapterTitle: chapters.title,
			chapterNumber: chapters.chapterNumber,
			chapterPublished: chapters.published,
			volumeId: volumes.id,
			volumeTitle: volumes.title,
			volumePublished: volumes.published,
			bookId: books.id,
			bookTitle: books.title,
			illustrationId: illustrations.id,
			illustrationImageUrl: illustrations.imageUrl,
			illustrationBlurhash: illustrations.blurhash,
			illustrationCaption: illustrations.caption
		})
		.from(momentSubmissions)
		.innerJoin(chapters, eq(chapters.id, momentSubmissions.chapterId))
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.leftJoin(illustrations, eq(illustrations.id, momentSubmissions.illustrationId))
		.where(and(...conditions))
		.orderBy(...orderBy)
		.limit(query.pageSize)
		.offset(offset);

	const items = rows.map((row) => {
		let href: string | null = null;
		if (row.chapterPublished && row.volumePublished) {
			const base = buildShareUrl({
				bookId: row.bookId,
				volumeId: row.volumeId,
				chapterId: row.chapterId,
				timestamp: row.timestampSeconds
			});
			href =
				row.versionId === 'default'
					? base
					: `${base}${base.includes('?') ? '&' : '?'}version=${encodeURIComponent(row.versionId)}`;
		}
		return {
			id: row.id,
			title: row.title,
			note: row.note,
			timestampSeconds: row.timestampSeconds,
			status: normalizeStatus(row.status),
			action: normalizeAction(row.action),
			targetMomentId: row.targetMomentId,
			reviewComment: row.reviewComment,
			createdAt: row.createdAt.toISOString(),
			reviewedAt: row.reviewedAt?.toISOString() ?? null,
			versionId: row.versionId,
			chapterId: row.chapterId,
			chapterTitle: row.chapterTitle,
			chapterNumber: row.chapterNumber,
			volumeId: row.volumeId,
			volumeTitle: row.volumeTitle,
			bookId: row.bookId,
			bookTitle: row.bookTitle,
			illustration:
				row.illustrationId && row.illustrationImageUrl
					? {
							id: row.illustrationId,
							imageUrl: row.illustrationImageUrl,
							blurhash: row.illustrationBlurhash,
							caption: row.illustrationCaption
						}
					: null,
			href
		};
	});

	return { items, total, page, pageSize: query.pageSize, totalPages };
}
