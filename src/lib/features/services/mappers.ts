import type { OfflineBook, OfflineVolume, OfflineChapter } from '$lib/features/offline-db';
import type {
	ServerBookDto,
	ServerChapterDto,
	ServerIllustrationDto,
	ServerVolumeDto
} from '$lib/shared/types';

export function mapServerBookToOfflineBook(serverBook: ServerBookDto): OfflineBook {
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
	serverVolume: ServerVolumeDto & { likesCount?: number }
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
	serverChapter: ServerChapterDto & { likesCount?: number }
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

export function mapServerIllustrationToOfflineIllustration(
	serverIllustration: ServerIllustrationDto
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
