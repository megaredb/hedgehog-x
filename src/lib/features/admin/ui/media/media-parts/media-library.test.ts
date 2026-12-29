import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes } from '$lib/shared/lib/utils';
import type { MediaLibraryFile } from '$lib/shared/types';
import {
	buildMediaFilesQuery,
	canDeleteMediaFile,
	defaultMediaViewMode,
	defaultUploadFolder,
	describeUploadHttpError,
	detectUploadType,
	filterUploadQueue,
	folderLabel,
	formatMediaDate,
	formatMediaDateTime,
	formatSpeedAndEta,
	isGifImageFile,
	isPdfFile,
	isTgsFile,
	mediaPageLimit,
	mediaPreviewKind,
	mediaUsageCount,
	mergeMediaFiles,
	removeMediaFile,
	replaceMediaFile,
	uploadAccept,
	uploadCountLabel,
	uploadProgressView,
	uploadedFilesDelta
} from './media-library';

function file(overrides: Partial<MediaLibraryFile> = {}): MediaLibraryFile {
	return {
		id: 'file-1',
		key: 'library/cover.png',
		url: '/media/cover.png',
		name: 'cover.png',
		size: 1024,
		lastModified: '2026-01-15T12:00:00Z',
		type: 'image',
		folder: 'library',
		...overrides
	};
}

describe('media library filters and labels', () => {
	it('labels folders, falling back to raw folder names and Общее', () => {
		assert.equal(folderLabel('books'), 'Обложки книг');
		assert.equal(folderLabel('custom'), 'custom');
		assert.equal(folderLabel(undefined), 'Общее');
		assert.equal(folderLabel(''), 'Общее');
	});

	it('derives the initial view mode and page size from the locked type', () => {
		assert.equal(defaultMediaViewMode(null), 'masonry');
		assert.equal(defaultMediaViewMode('image'), 'masonry');
		assert.equal(defaultMediaViewMode('audio'), 'list');
		assert.equal(defaultMediaViewMode('document'), 'list');
		assert.equal(mediaPageLimit('masonry'), 36);
		assert.equal(mediaPageLimit('list'), 40);
	});

	it('formatMediaDate returns an empty string without a date', () => {
		assert.equal(formatMediaDate(null), '');
		assert.equal(formatMediaDate(undefined), '');
		assert.match(formatMediaDate('2026-01-15T12:00:00Z'), /2026/);
	});

	it('formatMediaDateTime handles missing and invalid values', () => {
		assert.equal(formatMediaDateTime(null), '—');
		assert.equal(formatMediaDateTime('not-a-date'), '—');
		assert.match(formatMediaDateTime('2026-01-15T12:00:00Z'), /^\d{2}\.\d{2}, \d{2}:\d{2}$/);
	});
});

describe('upload type helpers', () => {
	it('detectUploadType prefers a locked type, then MIME, then extension', () => {
		assert.equal(detectUploadType({ name: 'a.png', type: 'image/png' }, 'audio'), 'audio');
		assert.equal(detectUploadType({ name: 'a.bin', type: 'audio/ogg' }, null), 'audio');
		assert.equal(detectUploadType({ name: 'a.bin', type: 'video/mp4' }, null), 'video');
		assert.equal(
			detectUploadType({ name: 'a.bin', type: 'application/octet-stream' }, null),
			'document'
		);
		assert.equal(detectUploadType({ name: 'a.WEBP', type: '' }, null), 'image');
		assert.equal(detectUploadType({ name: 'a.M4A', type: '' }, null), 'audio');
		assert.equal(detectUploadType({ name: 'a.mov', type: '' }, null), 'video');
		assert.equal(detectUploadType({ name: 'a.PDF', type: '' }, null), 'document');
	});

	it('uploadAccept returns the accept attribute for each type', () => {
		assert.match(uploadAccept('image'), /image\/avif/);
		assert.match(uploadAccept('audio'), /audio\/\*/);
		assert.match(uploadAccept('video'), /video\/\*/);
		assert.equal(
			uploadAccept('document'),
			'.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.epub'
		);
	});

	it('defaultUploadFolder respects defaultFolder, activeFolder, then the type', () => {
		assert.equal(defaultUploadFolder('image', 'books', 'volume'), 'books');
		assert.equal(defaultUploadFolder('image', '', 'volume'), 'volume');
		assert.equal(defaultUploadFolder('image', '', ''), 'library');
		assert.equal(defaultUploadFolder('audio', '', ''), 'audio');
		assert.equal(defaultUploadFolder('video', '', ''), 'video');
		assert.equal(defaultUploadFolder('document', '', ''), 'documents');
	});

	it('recognizes pdf, tgs and gif files', () => {
		assert.equal(isPdfFile(file({ mimeType: 'application/pdf' })), true);
		assert.equal(isPdfFile(file({ name: 'x.PDF' })), true);
		assert.equal(isPdfFile(file({ key: 'docs/x.pdf' })), true);
		assert.equal(isPdfFile(file()), false);

		assert.equal(isTgsFile(file({ name: 'sticker.TGS' })), true);
		assert.equal(isTgsFile(file({ key: 'stickers/x.tgs' })), true);
		assert.equal(isTgsFile(file({ mimeType: 'application/x-tgsticker' })), true);
		assert.equal(isTgsFile(file()), false);

		assert.equal(isGifImageFile(file({ name: 'anim.GIF' })), true);
		assert.equal(isGifImageFile(file({ name: 'anim.gif', type: 'video' })), false);
	});
});

describe('media preview kind', () => {
	it('follows the original branch order', () => {
		assert.equal(mediaPreviewKind(file()), 'image');
		assert.equal(mediaPreviewKind(file({ type: 'audio' })), 'audio');
		assert.equal(mediaPreviewKind(file({ type: 'video' })), 'video');
		assert.equal(mediaPreviewKind(file({ type: 'document', name: 'x.tgs' })), 'tgs');
		assert.equal(mediaPreviewKind(file({ type: 'document', name: 'x.pdf' })), 'pdf');
		assert.equal(mediaPreviewKind(file({ type: 'document', name: 'x.txt' })), 'other');
	});
});

describe('media files query', () => {
	it('builds the same params the browser used to send', () => {
		const query = buildMediaFilesQuery({
			type: 'image',
			page: 2,
			limit: 36,
			folder: 'library',
			search: '  cat  ',
			unusedOnly: true
		});
		const params = new URLSearchParams(query);
		assert.equal(params.get('type'), 'image');
		assert.equal(params.get('page'), '2');
		assert.equal(params.get('limit'), '36');
		assert.equal(params.get('folder'), 'library');
		assert.equal(params.get('q'), 'cat');
		assert.equal(params.get('unusedOnly'), '1');
	});

	it('omits empty optional params', () => {
		const query = buildMediaFilesQuery({
			type: 'all',
			page: 1,
			limit: 40,
			folder: '',
			search: '   ',
			unusedOnly: false
		});
		const params = new URLSearchParams(query);
		assert.equal(params.has('folder'), false);
		assert.equal(params.has('q'), false);
		assert.equal(params.has('unusedOnly'), false);
	});
});

describe('media files list mutations', () => {
	it('merges pages while dropping duplicate keys from the incoming page', () => {
		const first = [file({ key: 'a' }), file({ key: 'b' })];
		const merged = mergeMediaFiles(first, [file({ key: 'b' }), file({ key: 'c' })]);
		assert.deepEqual(
			merged.map((item) => item.key),
			['a', 'b', 'c']
		);
	});

	it('replaces by id and removes by id without touching other files', () => {
		const list = [file({ id: '1' }), file({ id: '2', key: 'b' })];
		const updated = replaceMediaFile(list, file({ id: '2', key: 'b2' }));
		assert.equal(updated[1]?.key, 'b2');
		assert.equal(updated[0]?.key, 'library/cover.png');
		assert.deepEqual(
			removeMediaFile(list, '1').map((item) => item.id),
			['2']
		);
		assert.equal(removeMediaFile(list, undefined).length, 2);
	});
});

describe('upload queue helpers', () => {
	it('filters empty files', () => {
		const queue = filterUploadQueue([
			{ name: 'a', size: 10 },
			{ name: 'b', size: 0 },
			null
		] as unknown as File[]);
		assert.deepEqual(
			queue.map((item) => item.name),
			['a']
		);
	});

	it('counts only non-deduplicated uploaded files towards the total', () => {
		assert.equal(uploadedFilesDelta([file(), file({ deduplicated: true }), file()]), 2);
	});

	it('uses the singular and plural upload toast labels', () => {
		assert.equal(uploadCountLabel(1, 'cover.png'), 'Загружен: cover.png');
		assert.equal(uploadCountLabel(3), 'Загружено файлов: 3');
	});

	it('counts usages and allows delete only for unused files in manage mode', () => {
		const unused = file();
		assert.equal(mediaUsageCount(unused), 0);
		assert.equal(canDeleteMediaFile(unused, 'manage', true), true);
		assert.equal(canDeleteMediaFile(unused, 'pick', true), false);
		assert.equal(canDeleteMediaFile(unused, 'manage', false), false);
		assert.equal(canDeleteMediaFile({ ...unused, id: undefined }, 'manage', true), false);
		const used = file({ usedIn: [{ kind: 'book', id: '1', label: 'Книга' }] });
		assert.equal(mediaUsageCount(used), 1);
		assert.equal(canDeleteMediaFile(used, 'manage', true), false);
	});
});

describe('upload error and progress helpers', () => {
	it('prefers the server message', () => {
		assert.equal(describeUploadHttpError(400, { message: 'Нет места' }), 'Нет места');
	});

	it('maps status codes to the original human messages', () => {
		assert.match(describeUploadHttpError(413, null), /413/);
		assert.match(describeUploadHttpError(504, null), /504/);
		assert.match(describeUploadHttpError(524, null), /524/);
		assert.match(describeUploadHttpError(429, null), /Слишком много запросов/);
		assert.equal(describeUploadHttpError(500, null), 'Не удалось загрузить файл (HTTP 500)');
	});

	it('shows only the route label before half a second or with zero loaded', () => {
		assert.equal(formatSpeedAndEta(0, 1000, 1000, 'R2 напрямую', 1100), 'R2 напрямую');
		assert.equal(formatSpeedAndEta(100, 1000, 1000, undefined, 1300), '');
	});

	it('formats speed and ETA for slow and fast uploads', () => {
		const start = 1_000_000;
		assert.equal(
			formatSpeedAndEta(1024 * 1024, 2 * 1024 * 1024, start, undefined, start + 1000),
			'1.0 МБ/с · ~1 с'
		);
		assert.equal(
			formatSpeedAndEta(1024 * 1024, 2 * 1024 * 1024, start, 'R2 напрямую', start + 1000),
			'1.0 МБ/с · ~1 с · R2 напрямую'
		);
		assert.equal(
			formatSpeedAndEta(10 * 1024, 20 * 1024, start, undefined, start + 2000),
			'5 КБ/с · ~2 с'
		);
		assert.equal(
			formatSpeedAndEta(2 * 1024 * 1024, 2 * 1024 * 1024, start, undefined, start + 1000),
			'2.0 МБ/с'
		);
		assert.equal(
			formatSpeedAndEta(5120, 5120 + 5120, start, undefined, start + 1000),
			'5 КБ/с · ~1 с'
		);
	});

	it('builds the three dropzone progress lines and caps percent at 99', () => {
		const view = uploadProgressView(50, 100, 1000, undefined, 2000);
		assert.equal(view.percent, 50);
		assert.equal(view.bytesLabel, formatBytes(50) + ' / ' + formatBytes(100));
		assert.equal(uploadProgressView(100, 100, 1000, undefined, 2000).percent, 99);
		assert.equal(uploadProgressView(-5, 100, 1000, undefined, 2000).percent, 0);
		assert.equal(uploadProgressView(10, 0, 1000, undefined, 2000).percent, 0);
	});
});
