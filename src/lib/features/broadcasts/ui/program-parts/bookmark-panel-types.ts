/** Bookmark shape rendered by the host's broadcast bookmarks panel. */
export interface BroadcastBookmark {
	id: string;
	chapterTitle?: string | null;
	chapterId?: string;
	versionId?: string;
	broadcastItemId?: string | null;
	programTimeSeconds?: number | null;
	timestampSeconds: number;
	note: string | null;
}

/** Public share state of a bookmark clip, or null when it is not shared. */
export interface BroadcastBookmarkClip {
	isPublic: boolean;
}
