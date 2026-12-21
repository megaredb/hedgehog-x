export type ContentStatus = 'ongoing' | 'completed' | 'hiatus' | 'dropped';
export type ContentTab = 'chapters' | 'illustrations' | 'volume';
export type ContentIntent = 'book' | 'volume' | 'chapter' | 'illustration';

export interface AdminBook {
	id: string;
	title: string;
	description: string | null;
	coverUrl: string | null;
	coverWidth: number | null;
	coverHeight: number | null;
	blurhash: string | null;
	themeColor: string | null;
	homeImageUrl: string | null;
	homeVideoUrl: string | null;
	homeImagePortraitX: number;
	homeImagePortraitY: number;
	homeImageLandscapeX: number;
	homeImageLandscapeY: number;
	homeVideoPortraitX: number;
	homeVideoPortraitY: number;
	homeVideoLandscapeX: number;
	homeVideoLandscapeY: number;
	sortOrder: number;
	status: string | null;
	createdAt: Date | string | null;
	updatedAt: Date | string | null;
	volumeCount: number;
}

export interface AdminVolume {
	id: string;
	bookId: string;
	bookTitle: string;
	volumeNumber: number | null;
	sortOrder: number;
	displayLabel: string | null;
	badgeLabel: string | null;
	title: string;
	description: string | null;
	coverUrl: string | null;
	coverWidth: number | null;
	coverHeight: number | null;
	blurhash: string | null;
	status: string | null;
	published: boolean;
	createdAt: Date | string | null;
	updatedAt: Date | string | null;
	chapterCount: number;
	illustrationCount: number;
	archiveCount: number;
}

export interface AdminChapter {
	id: string;
	volumeId: string;
	chapterNumber: number;
	parentChapterId: string | null;
	partOrder: number | null;
	title: string;
	audioUrl: string;
	audioSizeBytes: number | null;
	durationSeconds: number;
	telegramPostUrl: string | null;
	published: boolean;
	createdAt: Date | string | null;
	updatedAt: Date | string | null;
}

export interface AdminChapterOption {
	id: string;
	chapterNumber: number;
	title: string;
	durationSeconds: number;
	parentChapterId: string | null;
	audioUrl?: string;
}

export interface AdminChapterMoment {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	timestampSeconds: number;
	illustrationId: string | null;
	sortOrder: number;
}

export interface AdminArchiveTrack {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	audioSizeBytes: number | null;
	durationSeconds: number;
	telegramPostUrl: string | null;
	chapterStart: number;
	chapterEnd: number;
	createdAt: Date | string | null;
	chapterNumber: number;
	chapterTitle: string;
	chapterAudioUrl: string;
}

export interface AdminIllustration {
	id: string;
	volumeId: string;
	imageUrl: string;
	blurhash: string | null;
	caption: string | null;
	sortOrder: number;
	createdAt: Date | string | null;
	updatedAt: Date | string | null;
}

export interface AdminAudioVersion {
	id: string;
	label: string;
	description: string | null;
	sortOrder: number;
}
