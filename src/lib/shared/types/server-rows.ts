/**
 * Structural DTOs for server rows consumed by the offline client.
 * They keep the client free of `$lib/server` type imports (FSD-06).
 */
export interface ServerBookDto {
	id: string;
	title: string;
	description?: string | null;
	coverUrl?: string | null;
	blurhash?: string | null;
	themeColor?: string | null;
	status?: string | null;
}

export interface ServerVolumeDto {
	id: string;
	bookId: string;
	volumeNumber?: number | null;
	sortOrder: number;
	displayLabel?: string | null;
	badgeLabel?: string | null;
	title: string;
	description?: string | null;
	coverUrl?: string | null;
	blurhash?: string | null;
	status?: string | null;
	published: boolean;
}

export interface ServerChapterDto {
	id: string;
	volumeId: string;
	chapterNumber: number;
	parentChapterId?: string | null;
	partOrder?: number | null;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
	telegramPostUrl?: string | null;
}

export interface ServerIllustrationDto {
	id: string;
	volumeId: string;
	imageUrl: string;
	blurhash?: string | null;
	caption?: string | null;
	sortOrder: number;
}

export interface ServerChapterAudioVersionDto {
	id: string;
	chapterId: string;
	versionId: string;
	title: string;
	audioUrl: string;
	durationSeconds: number;
	audioSizeBytes?: number | null;
	chapterStart: number;
	chapterEnd: number;
}

export interface ServerChapterMomentDto {
	id: string;
	chapterId: string;
	versionId?: string | null;
	title: string;
	timestampSeconds: number;
	illustrationId?: string | null;
	sortOrder?: number | null;
}

export interface ServerBookWithRelationsDto extends ServerBookDto {
	volumes: Array<
		ServerVolumeDto & { chapters: ServerChapterDto[]; illustrations: ServerIllustrationDto[] }
	>;
	chapterAudioVersions?: ServerChapterAudioVersionDto[];
	chapterMoments?: ServerChapterMomentDto[];
}
