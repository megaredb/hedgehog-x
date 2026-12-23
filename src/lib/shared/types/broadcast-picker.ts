/**
 * Broadcast chapter-picker DTOs shared by the server library loader and the UI
 * picker components. Pure types only.
 */
export interface PickerVersion {
	versionId: string;
	title: string;
	label: string;
	durationSeconds: number;
}

export interface PickerChapter {
	id: string;
	title: string;
	chapterNumber: number;
	durationSeconds: number;
	versions: PickerVersion[];
	/** Admin pickers also show unpublished chapters and mark them in the UI. */
	published?: boolean;
}

export interface PickerVolume {
	id: string;
	title: string;
	volumeNumber: number | null;
	/** Present in the server picker library; optional for lightweight UI fixtures. */
	sortOrder?: number;
	displayLabel: string | null;
	badgeLabel?: string | null;
	coverUrl?: string | null;
	chapters: PickerChapter[];
}

export interface PickerBook {
	id: string;
	title: string;
	coverUrl: string | null;
	volumes: PickerVolume[];
}

export interface PickerChapterMatch {
	book: PickerBook;
	volume: PickerVolume;
	chapter: PickerChapter;
}

export interface PickerSearchResult {
	matches: PickerChapterMatch[];
	/** Total matches before applying the display limit. */
	total: number;
}
