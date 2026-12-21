import { desc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { books, chapters, momentSubmissions, volumes } from '$lib/server/db/schema';
import { buildShareUrl } from '$lib/components/share/share';

export type MomentProposalStatus = 'pending' | 'approved' | 'rejected';

export interface UserMomentProposal {
	id: string;
	title: string;
	note: string | null;
	timestampSeconds: number;
	status: MomentProposalStatus;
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
	href: string | null;
}

function normalizeStatus(status: string): MomentProposalStatus {
	if (status === 'approved' || status === 'rejected') return status;
	return 'pending';
}

/** Latest moment submissions of one user with chapter/book context for /profile. */
export async function getUserMomentProposals(
	userId: string,
	limit = 50
): Promise<UserMomentProposal[]> {
	const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
	const rows = await db
		.select({
			id: momentSubmissions.id,
			title: momentSubmissions.title,
			note: momentSubmissions.note,
			timestampSeconds: momentSubmissions.timestampSeconds,
			status: momentSubmissions.status,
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
			bookId: books.id,
			bookTitle: books.title
		})
		.from(momentSubmissions)
		.innerJoin(chapters, eq(chapters.id, momentSubmissions.chapterId))
		.innerJoin(volumes, eq(volumes.id, chapters.volumeId))
		.innerJoin(books, eq(books.id, volumes.bookId))
		.where(eq(momentSubmissions.userId, userId))
		.orderBy(desc(momentSubmissions.createdAt))
		.limit(safeLimit);

	return rows.map((row) => {
		let href: string | null = null;
		if (row.chapterPublished) {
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
			href
		};
	});
}
