export type DriveImportAction = 'create' | 'update';
export type DriveImportItemState = 'pending' | 'downloading' | 'saving' | 'done' | 'failed';
export type DriveImportJobState = 'queued' | 'running' | 'done' | 'failed';

export interface DriveImportJobItem {
	fileId: string;
	name: string;
	size: number;
	chapterNumber: number;
	title: string;
	action: DriveImportAction;
	status: DriveImportItemState;
	bytesDone: number;
	error: string | null;
	chapterId: string | null;
}

export interface DriveImportJobSnapshot {
	id: string;
	status: DriveImportJobState;
	folderId: string;
	volumeId: string;
	createdAt: number;
	startedAt: number | null;
	finishedAt: number | null;
	error: string | null;
	totalBytes: number;
	bytesDone: number;
	items: DriveImportJobItem[];
}
