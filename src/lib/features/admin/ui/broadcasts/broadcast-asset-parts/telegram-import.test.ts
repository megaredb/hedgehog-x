import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	formatTelegramImportBytes,
	resolveTelegramImportTitle,
	telegramImportFormatRows
} from './telegram-import';

describe('telegram import preview formats', () => {
	it('omits zero-count formats and maps Russian-independent labels', () => {
		const rows = telegramImportFormatRows({ formats: { webp: 4, tgs: 0, webm: 1 } });
		assert.deepEqual(rows, [
			{ format: 'webp', count: 4, label: 'WebP' },
			{ format: 'webm', count: 1, label: 'WebM' }
		]);
	});

	it('returns no rows without a preview', () => {
		assert.deepEqual(telegramImportFormatRows(null), []);
	});
});

describe('telegram import approximate size', () => {
	it('shows an unknown-size label for zero bytes', () => {
		assert.equal(formatTelegramImportBytes(0), 'размер уточняется');
	});

	it('formats bytes, whole KB and comma-decimal MB', () => {
		assert.equal(formatTelegramImportBytes(512), '512 Б');
		assert.equal(formatTelegramImportBytes(1024), '1 КБ');
		assert.equal(formatTelegramImportBytes(1536), '2 КБ');
		assert.equal(formatTelegramImportBytes(1025), '1 КБ');
		assert.equal(formatTelegramImportBytes(1024 * 1024), '1,0 МБ');
		assert.equal(formatTelegramImportBytes(1.5 * 1024 * 1024), '1,5 МБ');
	});
});

describe('resolveTelegramImportTitle', () => {
	const preview = { title: 'Имя из Telegram', existingPackTitle: null as string | null };

	it('prefers the typed title and falls back to the preview title', () => {
		assert.equal(resolveTelegramImportTitle(preview, '  Моё имя  '), 'Моё имя');
		assert.equal(resolveTelegramImportTitle(preview, '   '), 'Имя из Telegram');
	});

	it('keeps the existing pack title for an update', () => {
		assert.equal(
			resolveTelegramImportTitle({ ...preview, existingPackTitle: 'Старый набор' }, 'Новое имя'),
			'Старый набор'
		);
	});
});
