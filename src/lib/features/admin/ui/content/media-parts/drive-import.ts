import {
	DRIVE_IMPORT_MAX_CHAPTER_NUMBER,
	DRIVE_IMPORT_MAX_FILES,
	DRIVE_IMPORT_MAX_TOTAL_BYTES,
	DRIVE_IMPORT_TITLE_MAX,
	isDriveAudioFile,
	suggestDriveChapter
} from '$lib/entities/drive';
import { adminStrings } from '$lib/shared/constants';

export interface ExistingChapterOption {
	id: string;
	chapterNumber: number;
	title: string;
}

export interface DriveFolderEntryView {
	id: string;
	name: string;
	mimeType: string;
	size: number | null;
	modifiedAt: string | null;
	isFolder: boolean;
}

export interface DriveFolderListingView {
	id: string;
	name: string;
	folders: DriveFolderEntryView[];
	files: DriveFolderEntryView[];
	truncated: boolean;
}

export interface DriveFolderTrailItem {
	id: string;
	name: string;
}

export interface DriveImportJobItemView {
	fileId: string;
	name: string;
	size: number;
	chapterNumber: number;
	title: string;
	action: 'create' | 'update';
	status: 'pending' | 'downloading' | 'saving' | 'done' | 'failed';
	bytesDone: number;
	error: string | null;
	chapterId: string | null;
}

export interface DriveImportJobSnapshotView {
	id: string;
	status: 'queued' | 'running' | 'done' | 'failed';
	folderId: string;
	volumeId: string;
	createdAt: number;
	startedAt: number | null;
	finishedAt: number | null;
	error: string | null;
	totalBytes: number;
	bytesDone: number;
	items: DriveImportJobItemView[];
}

export interface ImportRow {
	fileId: string;
	name: string;
	size: number;
	chapterNumberText: string;
	title: string;
	enabled: boolean;
}

export interface DriveImportRequestItem {
	fileId: string;
	chapterNumber: number;
	title: string;
	action: 'create' | 'update';
}

export type DriveImportValidation =
	{ ok: true; items: DriveImportRequestItem[] } | { ok: false; error: string };

export interface DriveImportToast {
	kind: 'success' | 'error';
	text: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
	return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

/** Whole non-negative chapter number, bounded by the API limit. */
export function parseChapterNumber(value: string): number | null {
	const trimmed = value.trim();
	if (!/^\d+$/.test(trimmed)) return null;
	const parsed = Number(trimmed);
	return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= DRIVE_IMPORT_MAX_CHAPTER_NUMBER
		? parsed
		: null;
}

export function isDriveFolderListing(data: unknown): data is DriveFolderListingView {
	const value = asRecord(data);
	return (
		value !== null &&
		typeof value.id === 'string' &&
		Array.isArray(value.folders) &&
		Array.isArray(value.files)
	);
}

export function isDriveImportJobSnapshot(data: unknown): data is DriveImportJobSnapshotView {
	const value = asRecord(data);
	return value !== null && typeof value.id === 'string' && Array.isArray(value.items);
}

/** Extracts the server error message from a JSON response payload. */
export function extractDriveApiErrorMessage(data: unknown): string | null {
	const value = asRecord(data);
	if (!value) return null;
	if (typeof value.message === 'string' && value.message) return value.message;
	if (typeof value.error === 'string' && value.error) return value.error;
	return null;
}

/** Audio files with a known size become editable import rows; conflicts and oversize rows stay off. */
export function buildImportRows(
	listing: DriveFolderListingView,
	existingByNumber: Map<number, ExistingChapterOption>,
	audioMaxBytes: number
): ImportRow[] {
	return listing.files
		.filter((file) => isDriveAudioFile(file) && file.size !== null && file.size > 0)
		.map((file) => {
			const size = file.size ?? 0;
			const suggestion = suggestDriveChapter(file.name);
			const exists =
				suggestion.chapterNumber !== null && existingByNumber.has(suggestion.chapterNumber);
			return {
				fileId: file.id,
				name: file.name,
				size,
				chapterNumberText:
					suggestion.chapterNumber === null ? '' : String(suggestion.chapterNumber),
				title: suggestion.title,
				enabled: suggestion.chapterNumber !== null && !exists && size <= audioMaxBytes
			};
		});
}

export function selectedImportSummary(rows: ImportRow[]): { count: number; bytes: number } {
	const selected = rows.filter((row) => row.enabled);
	return {
		count: selected.length,
		bytes: selected.reduce((sum, row) => sum + row.size, 0)
	};
}

/** «Выбрать новые» turns on every row that still has a free, valid and fitting chapter number. */
export function selectNewImportRows(
	rows: ImportRow[],
	existingByNumber: Map<number, ExistingChapterOption>,
	audioMaxBytes: number
): ImportRow[] {
	return rows.map((row) => {
		const number = parseChapterNumber(row.chapterNumberText);
		if (number === null || existingByNumber.has(number) || row.size > audioMaxBytes) return row;
		return row.enabled ? row : { ...row, enabled: true };
	});
}

export function clearImportSelection(rows: ImportRow[]): ImportRow[] {
	return rows.map((row) => (row.enabled ? { ...row, enabled: false } : row));
}

/** Editing the number invalidates an already enabled row; a valid number keeps its checkbox as is. */
export function applyChapterNumberInput(row: ImportRow, value: string): ImportRow {
	return {
		...row,
		chapterNumberText: value,
		enabled: parseChapterNumber(value) === null ? false : row.enabled
	};
}

/** Validates the selected rows in the same order as the API and builds its request items. */
export function validateDriveImport(
	rows: ImportRow[],
	existingByNumber: Map<number, ExistingChapterOption>,
	audioMaxBytes: number
): DriveImportValidation {
	const { count, bytes } = selectedImportSummary(rows);
	if (count === 0) return { ok: false, error: adminStrings.driveImportErrorSelect };
	if (count > DRIVE_IMPORT_MAX_FILES) {
		return { ok: false, error: adminStrings.driveImportErrorMaxFiles };
	}
	if (bytes > DRIVE_IMPORT_MAX_TOTAL_BYTES) {
		return { ok: false, error: adminStrings.driveImportErrorTooBig };
	}
	const seenNumbers = new Set<number>();
	const items: DriveImportRequestItem[] = [];
	for (const row of rows) {
		if (!row.enabled) continue;
		const number = parseChapterNumber(row.chapterNumberText);
		if (number === null) return { ok: false, error: adminStrings.driveImportErrorNumber };
		if (seenNumbers.has(number)) {
			return { ok: false, error: adminStrings.driveImportErrorDuplicate };
		}
		if (row.size > audioMaxBytes) {
			return { ok: false, error: adminStrings.driveImportFileTooLarge };
		}
		seenNumbers.add(number);
		const conflict = existingByNumber.get(number);
		const title = conflict ? conflict.title : row.title.trim();
		if (!conflict && !title) return { ok: false, error: adminStrings.driveImportErrorTitle };
		if (title.length > DRIVE_IMPORT_TITLE_MAX) {
			return { ok: false, error: adminStrings.driveImportErrorTitle };
		}
		items.push({
			fileId: row.fileId,
			chapterNumber: number,
			title,
			action: conflict ? 'update' : 'create'
		});
	}
	return { ok: true, items };
}

export function isDriveImportJobActive(job: DriveImportJobSnapshotView | null): boolean {
	return job !== null && (job.status === 'queued' || job.status === 'running');
}

export function driveImportProgressPercent(job: DriveImportJobSnapshotView | null): number {
	if (!job || job.totalBytes <= 0) return 0;
	return Math.min(100, Math.round((job.bytesDone / job.totalBytes) * 100));
}

export function driveImportItemStatusLabel(status: DriveImportJobItemView['status']): string {
	switch (status) {
		case 'pending':
			return adminStrings.driveImportStatusPending;
		case 'downloading':
			return adminStrings.driveImportStatusDownloading;
		case 'saving':
			return adminStrings.driveImportStatusSaving;
		case 'done':
			return adminStrings.driveImportStatusDone;
		default:
			return adminStrings.driveImportStatusFailed;
	}
}

/** The toast shown once when the job leaves the queued/running states. */
export function driveImportOutcome(snapshot: DriveImportJobSnapshotView): DriveImportToast {
	const failed = snapshot.items.filter((item) => item.status === 'failed').length;
	if (snapshot.status === 'failed' || failed === snapshot.items.length) {
		return { kind: 'error', text: adminStrings.driveImportJobFailed };
	}
	if (failed > 0) return { kind: 'error', text: adminStrings.driveImportJobPartial };
	return { kind: 'success', text: adminStrings.driveImportJobDone };
}

/** Folders named like an old version still get the warning badge. */
export function isOldDriveVersionFolder(name: string): boolean {
	return /old\s*version/i.test(name);
}

/** Per-volume sessionStorage key keeps a reloaded dialog polling the same import job. */
export function driveImportJobStorageKey(volumeId: string): string {
	return 'hedgehog:drive-import-job:' + volumeId;
}
