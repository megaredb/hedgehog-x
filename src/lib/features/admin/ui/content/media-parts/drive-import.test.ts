import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { DRIVE_IMPORT_TITLE_MAX } from '$lib/entities/drive';
import {
	applyChapterNumberInput,
	buildImportRows,
	clearImportSelection,
	driveImportItemStatusLabel,
	driveImportJobStorageKey,
	driveImportOutcome,
	driveImportProgressPercent,
	extractDriveApiErrorMessage,
	isDriveFolderListing,
	isDriveImportJobActive,
	isDriveImportJobSnapshot,
	isOldDriveVersionFolder,
	parseChapterNumber,
	selectNewImportRows,
	selectedImportSummary,
	validateDriveImport,
	type DriveFolderEntryView,
	type DriveFolderListingView,
	type DriveImportJobItemView,
	type DriveImportJobSnapshotView,
	type ExistingChapterOption,
	type ImportRow
} from './drive-import';

const MB = 1024 * 1024;

function file(overrides: Partial<DriveFolderEntryView> = {}): DriveFolderEntryView {
	return {
		id: 'file-1',
		name: '01. Первый снег.mp3',
		mimeType: 'audio/mpeg',
		size: 10 * MB,
		modifiedAt: null,
		isFolder: false,
		...overrides
	};
}

function listing(files: DriveFolderEntryView[] = []): DriveFolderListingView {
	return { id: 'root', name: 'Root', folders: [], files, truncated: false };
}

function row(overrides: Partial<ImportRow> = {}): ImportRow {
	return {
		fileId: 'row-1',
		name: '01. Первый снег.mp3',
		size: 10 * MB,
		chapterNumberText: '1',
		title: 'Первый снег',
		enabled: true,
		...overrides
	};
}

function jobItem(overrides: Partial<DriveImportJobItemView> = {}): DriveImportJobItemView {
	return {
		fileId: 'item-1',
		name: '01. Первый снег.mp3',
		size: 10 * MB,
		chapterNumber: 1,
		title: 'Первый снег',
		action: 'create',
		status: 'pending',
		bytesDone: 0,
		error: null,
		chapterId: null,
		...overrides
	};
}

function job(overrides: Partial<DriveImportJobSnapshotView> = {}): DriveImportJobSnapshotView {
	return {
		id: 'job-1',
		status: 'running',
		folderId: 'root',
		volumeId: 'volume-1',
		createdAt: 1,
		startedAt: 2,
		finishedAt: null,
		error: null,
		totalBytes: 10 * MB,
		bytesDone: 5 * MB,
		items: [jobItem()],
		...overrides
	};
}

const EXISTING: ExistingChapterOption[] = [
	{ id: 'chapter-4', chapterNumber: 4, title: 'Глава 4. Старый мост' }
];
const EXISTING_BY_NUMBER = new Map(EXISTING.map((chapter) => [chapter.chapterNumber, chapter]));

describe('parseChapterNumber', () => {
	it('accepts a trimmed whole non-negative number inside the API limit', () => {
		assert.equal(parseChapterNumber('12'), 12);
		assert.equal(parseChapterNumber(' 7 '), 7);
		assert.equal(parseChapterNumber('0'), 0);
		assert.equal(parseChapterNumber('007'), 7);
		assert.equal(parseChapterNumber('2147483647'), 2147483647);
	});

	it('rejects fractions, signs, blanks and out-of-range numbers', () => {
		for (const value of ['', ' ', '1.5', '-1', '+1', '1e2', 'abc', '12a', '2147483648']) {
			assert.equal(parseChapterNumber(value), null, value);
		}
	});
});

describe('buildImportRows', () => {
	it('keeps only sized audio files and preselects free, valid and fitting rows', () => {
		const rows = buildImportRows(
			listing([
				file({ id: 'new', name: '05. Ночные огни.mp3', size: 40 * MB }),
				file({ id: 'conflict', name: '04. Старый мост.mp3', size: 40 * MB }),
				file({ id: 'no-number', name: 'Бонус.mp3', size: 40 * MB }),
				file({ id: 'too-large', name: '06. Огромная глава.mp3', size: 700 * MB }),
				file({ id: 'not-audio', name: 'обложка.jpg', mimeType: 'image/jpeg' }),
				file({ id: 'wrong-mime', name: '07. Не mp3.mp3', mimeType: 'audio/mp4' }),
				file({ id: 'no-size', name: '08. Без размера.mp3', size: null }),
				file({ id: 'empty', name: '09. Пустой.mp3', size: 0 })
			]),
			EXISTING_BY_NUMBER,
			500 * MB
		);

		assert.deepEqual(
			rows.map((item) => [item.fileId, item.chapterNumberText, item.title, item.enabled]),
			[
				['new', '5', 'Ночные огни', true],
				['conflict', '4', 'Старый мост', false],
				['no-number', '', 'Бонус', false],
				['too-large', '6', 'Огромная глава', false]
			]
		);
		assert.equal(rows[0]?.size, 40 * MB);
	});
});

describe('row selection helpers', () => {
	it('summarises only enabled rows', () => {
		assert.deepEqual(selectedImportSummary([row(), row({ enabled: false, size: 99 })]), {
			count: 1,
			bytes: 10 * MB
		});
		assert.deepEqual(selectedImportSummary([]), { count: 0, bytes: 0 });
	});

	it('turns on every free, valid and fitting row and leaves the rest untouched', () => {
		const rows = [
			row({ fileId: 'off', enabled: false }),
			row({ fileId: 'conflict', chapterNumberText: '4', enabled: false }),
			row({ fileId: 'invalid', chapterNumberText: 'x', enabled: false }),
			row({ fileId: 'big', size: 600 * MB, enabled: false }),
			row({ fileId: 'already', enabled: true })
		];
		const next = selectNewImportRows(rows, EXISTING_BY_NUMBER, 500 * MB);
		assert.deepEqual(
			next.map((item) => item.enabled),
			[true, false, false, false, true]
		);
		assert.deepEqual(
			rows.map((item) => item.enabled),
			[false, false, false, false, true]
		);
	});

	it('clears every enabled row without mutating the input', () => {
		const rows = [row(), row({ fileId: 'two', enabled: false })];
		const next = clearImportSelection(rows);
		assert.deepEqual(
			next.map((item) => item.enabled),
			[false, false]
		);
		assert.equal(rows[0]?.enabled, true);
	});

	it('disables a row when its chapter number becomes invalid and preserves it otherwise', () => {
		assert.deepEqual(applyChapterNumberInput(row(), 'abc'), {
			...row(),
			chapterNumberText: 'abc',
			enabled: false
		});
		assert.deepEqual(applyChapterNumberInput(row({ enabled: false }), '3'), {
			...row({ enabled: false }),
			chapterNumberText: '3',
			enabled: false
		});
	});
});

describe('validateDriveImport', () => {
	it('builds create and update items in row order and trims new titles', () => {
		const result = validateDriveImport(
			[
				row({ fileId: 'a', chapterNumberText: ' 6 ', title: '  Новая глава  ' }),
				row({ fileId: 'b', chapterNumberText: '4', title: 'Чужое название' }),
				row({ fileId: 'off', enabled: false, chapterNumberText: 'not-a-number' })
			],
			EXISTING_BY_NUMBER,
			500 * MB
		);
		assert.deepEqual(result, {
			ok: true,
			items: [
				{ fileId: 'a', chapterNumber: 6, title: 'Новая глава', action: 'create' },
				{
					fileId: 'b',
					chapterNumber: 4,
					title: 'Глава 4. Старый мост',
					action: 'update'
				}
			]
		});
	});

	it('requires a selection', () => {
		assert.deepEqual(validateDriveImport([row({ enabled: false })], EXISTING_BY_NUMBER, 500 * MB), {
			ok: false,
			error: adminStrings.driveImportErrorSelect
		});
	});

	it('enforces the file count and total size limits', () => {
		const many = Array.from({ length: 101 }, (_, index) =>
			row({ fileId: 'f' + index, chapterNumberText: String(index + 1) })
		);
		assert.deepEqual(validateDriveImport(many, new Map(), 500 * MB), {
			ok: false,
			error: adminStrings.driveImportErrorMaxFiles
		});
		assert.deepEqual(
			validateDriveImport(
				[
					row({ fileId: 'a', size: 1.5 * 1024 * MB }),
					row({ fileId: 'b', chapterNumberText: '2', size: 1.5 * 1024 * MB })
				],
				new Map(),
				2 * 1024 * MB
			),
			{ ok: false, error: adminStrings.driveImportErrorTooBig }
		);
	});

	it('reports invalid, duplicate and oversized rows', () => {
		assert.deepEqual(validateDriveImport([row({ chapterNumberText: '' })], new Map(), 500 * MB), {
			ok: false,
			error: adminStrings.driveImportErrorNumber
		});
		assert.deepEqual(
			validateDriveImport([row({ fileId: 'a' }), row({ fileId: 'b' })], new Map(), 500 * MB),
			{ ok: false, error: adminStrings.driveImportErrorDuplicate }
		);
		assert.deepEqual(validateDriveImport([row({ size: 600 * MB })], new Map(), 500 * MB), {
			ok: false,
			error: adminStrings.driveImportFileTooLarge
		});
	});

	it('requires a new title within the length limit', () => {
		assert.deepEqual(validateDriveImport([row({ title: '   ' })], new Map(), 500 * MB), {
			ok: false,
			error: adminStrings.driveImportErrorTitle
		});
		assert.deepEqual(
			validateDriveImport(
				[row({ title: 'x'.repeat(DRIVE_IMPORT_TITLE_MAX + 1) })],
				new Map(),
				500 * MB
			),
			{ ok: false, error: adminStrings.driveImportErrorTitle }
		);
	});
});

describe('job helpers', () => {
	it('detects whether a job is still active', () => {
		assert.equal(isDriveImportJobActive(null), false);
		assert.equal(isDriveImportJobActive(job({ status: 'queued' })), true);
		assert.equal(isDriveImportJobActive(job({ status: 'running' })), true);
		assert.equal(isDriveImportJobActive(job({ status: 'done' })), false);
		assert.equal(isDriveImportJobActive(job({ status: 'failed' })), false);
	});

	it('rounds progress and treats a zero total as empty', () => {
		assert.equal(driveImportProgressPercent(null), 0);
		assert.equal(driveImportProgressPercent(job({ bytesDone: 1, totalBytes: 0 })), 0);
		assert.equal(driveImportProgressPercent(job({ bytesDone: 10 * MB, totalBytes: 30 * MB })), 33);
		assert.equal(driveImportProgressPercent(job({ bytesDone: 20, totalBytes: 10 })), 100);
	});

	it('labels every item status', () => {
		assert.equal(driveImportItemStatusLabel('pending'), adminStrings.driveImportStatusPending);
		assert.equal(
			driveImportItemStatusLabel('downloading'),
			adminStrings.driveImportStatusDownloading
		);
		assert.equal(driveImportItemStatusLabel('saving'), adminStrings.driveImportStatusSaving);
		assert.equal(driveImportItemStatusLabel('done'), adminStrings.driveImportStatusDone);
		assert.equal(driveImportItemStatusLabel('failed'), adminStrings.driveImportStatusFailed);
	});

	it('maps the finished job to the toast shown once', () => {
		const done = jobItem({ status: 'done' });
		const failed = jobItem({ fileId: 'item-2', status: 'failed' });
		assert.deepEqual(driveImportOutcome(job({ status: 'done', items: [done] })), {
			kind: 'success',
			text: adminStrings.driveImportJobDone
		});
		assert.deepEqual(driveImportOutcome(job({ status: 'done', items: [done, failed] })), {
			kind: 'error',
			text: adminStrings.driveImportJobPartial
		});
		assert.deepEqual(driveImportOutcome(job({ status: 'failed', items: [done] })), {
			kind: 'error',
			text: adminStrings.driveImportJobFailed
		});
		assert.deepEqual(driveImportOutcome(job({ status: 'done', items: [failed, failed] })), {
			kind: 'error',
			text: adminStrings.driveImportJobFailed
		});
		assert.deepEqual(driveImportOutcome(job({ status: 'done', items: [] })), {
			kind: 'error',
			text: adminStrings.driveImportJobFailed
		});
	});

	it('keeps a per-volume session storage key', () => {
		assert.equal(driveImportJobStorageKey('volume-7'), 'hedgehog:drive-import-job:volume-7');
	});
});

describe('response guards', () => {
	it('accepts a folder listing only with an id and both file arrays', () => {
		assert.equal(isDriveFolderListing(listing()), true);
		assert.equal(isDriveFolderListing({ id: 'root', files: [], folders: null }), false);
		assert.equal(isDriveFolderListing({ id: 1, files: [], folders: [] }), false);
		assert.equal(isDriveFolderListing(null), false);
	});

	it('accepts a job snapshot only with an id and an items array', () => {
		assert.equal(isDriveImportJobSnapshot(job()), true);
		assert.equal(isDriveImportJobSnapshot({ id: 'job-1' }), false);
		assert.equal(isDriveImportJobSnapshot({ id: 'job-1', items: 'nope' }), false);
		assert.equal(isDriveImportJobSnapshot(null), false);
	});

	it('prefers message then error from a JSON error payload', () => {
		assert.equal(extractDriveApiErrorMessage({ message: ' boom ', error: 'fallback' }), ' boom ');
		assert.equal(extractDriveApiErrorMessage({ message: '', error: 'fallback' }), 'fallback');
		assert.equal(extractDriveApiErrorMessage({ error: '' }), null);
		assert.equal(extractDriveApiErrorMessage('not json'), null);
		assert.equal(extractDriveApiErrorMessage(null), null);
	});

	it('marks old version folders by name', () => {
		assert.equal(isOldDriveVersionFolder('Old version 2'), true);
		assert.equal(isOldDriveVersionFolder('Старая версия'), false);
	});
});
