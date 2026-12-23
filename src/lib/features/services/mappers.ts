import type { OfflineBook, OfflineVolume, OfflineChapter } from '$lib/features/offline-db';

type ServerBook = typeof import('$lib/server/db/schema').books.$inferSelect;
type ServerVolume = typeof import('$lib/server/db/schema').volumes.$inferSelect;
type ServerChapter = typeof import('$lib/server/db/schema').chapters.$inferSelect;

export function mapServerBookToOfflineBook(serverBook: ServerBook): OfflineBook {
	return {
		id: serverBook.id,
		title: serverBook.title,
		description: serverBook.description,
		coverUrl: serverBook.coverUrl || '',
		blurhash: serverBook.blurhash,
		themeColor: serverBook.themeColor,
		status: serverBook.status || 'ongoing'
	};
}

// Includes optional likesCount returned via query aggregates
export function mapServerVolumeToOfflineVolume(
	serverVolume: ServerVolume & { likesCount?: number }
): OfflineVolume {
	return {
		id: serverVolume.id,
		bookId: serverVolume.bookId,
		volumeNumber: serverVolume.volumeNumber ?? null,
		sortOrder: serverVolume.sortOrder,
		displayLabel: serverVolume.displayLabel ?? null,
		badgeLabel: serverVolume.badgeLabel ?? null,
		title: serverVolume.title,
		description: serverVolume.description,
		coverUrl: serverVolume.coverUrl || '',
		blurhash: serverVolume.blurhash,
		status: serverVolume.status || 'ongoing',
		published: serverVolume.published,
		likesCount: serverVolume.likesCount || 0
	};
}

export function mapServerChapterToOfflineChapter(
	serverChapter: ServerChapter & { likesCount?: number }
): OfflineChapter {
	return {
		id: serverChapter.id,
		volumeId: serverChapter.volumeId,
		chapterNumber: serverChapter.chapterNumber,
		parentChapterId: serverChapter.parentChapterId ?? null,
		partOrder: serverChapter.partOrder ?? null,
		title: serverChapter.title,
		audioUrl: serverChapter.audioUrl,
		durationSeconds: serverChapter.durationSeconds,
		audioSizeBytes: serverChapter.audioSizeBytes ?? null,
		telegramPostUrl: serverChapter.telegramPostUrl,
		likesCount: serverChapter.likesCount || 0
	};
}

type ServerIllustration = typeof import('$lib/server/db/schema').illustrations.$inferSelect;

export function mapServerIllustrationToOfflineIllustration(
	serverIllustration: ServerIllustration
): import('$lib/features/offline-db').OfflineIllustration {
	return {
		id: serverIllustration.id,
		volumeId: serverIllustration.volumeId,
		imageUrl: serverIllustration.imageUrl,
		blurhash: serverIllustration.blurhash,
		caption: serverIllustration.caption,
		sortOrder: serverIllustration.sortOrder
	};
}
