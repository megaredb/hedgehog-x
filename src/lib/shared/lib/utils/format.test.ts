import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	decimalHours,
	formatBroadcastDuration,
	formatBytes,
	formatCacheBytes,
	formatDecimalHours,
	formatEta,
	formatStorageBytes,
	formatVolumeLabel
} from '$lib/shared/lib/utils/format';

describe('format helpers', () => {
	it('formats byte sizes in Russian units', () => {
		assert.equal(formatBytes(0), '0 Б');
		assert.equal(formatBytes(512), '512 Б');
		assert.equal(formatBytes(1024 * 1024), '1.0 МБ');
		assert.equal(formatBytes(1.5 * 1024 * 1024 * 1024), '1.5 ГБ');
	});

	it('truncates decimal hours to one digit instead of rounding up', () => {
		assert.equal(decimalHours(62 * 3600 + 58 * 60), 62.9);
		assert.equal(decimalHours(62 * 3600 + 59 * 60), 62.9);
		assert.equal(decimalHours(62 * 3600 + 53 * 60 + 59), 62.8);
		assert.equal(decimalHours(13500), 3.7);
		assert.equal(decimalHours(-100), 0);
		assert.equal(decimalHours(Number.NaN), 0);
		assert.equal(formatDecimalHours(62 * 3600 + 58 * 60), '62,9');
	});

	it('keeps the storage estimate byte format distinct from the compact one', () => {
		assert.equal(formatStorageBytes(0), '0 МБ');
		assert.equal(formatStorageBytes(null), '0 МБ');
		assert.equal(formatStorageBytes(Number.NaN), '0 МБ');
		assert.equal(formatStorageBytes(512), '512 Б');
		assert.equal(formatStorageBytes(1024), '1 КБ');
		assert.equal(formatStorageBytes(1048576), '1.00 МБ');
		assert.equal(formatStorageBytes(1073741824), '1.00 ГБ');
	});

	it('formats offline cache progress and ETA', () => {
		assert.equal(formatCacheBytes(0), '0 МБ');
		assert.equal(formatCacheBytes(512 * 1024), '512 КБ');
		assert.equal(formatCacheBytes(1.5 * 1024 * 1024), '1.5 МБ');
		assert.equal(formatEta(0), 'меньше минуты');
		assert.equal(formatEta(30), '~30 с');
		assert.equal(formatEta(125), '~2 мин 5 с');
	});

	it('formats broadcast word durations with optional seconds', () => {
		assert.equal(formatBroadcastDuration(45), '45 сек');
		assert.equal(formatBroadcastDuration(125), '2 мин');
		assert.equal(formatBroadcastDuration(3930), '1 ч 5 мин');
		assert.equal(formatBroadcastDuration(45, { includeSeconds: false }), '0 мин');
		assert.equal(formatBroadcastDuration(3600), '1 ч 0 мин');
	});

	it('uses custom displayLabel when present and falls back to Том N', () => {
		assert.equal(formatVolumeLabel({ volumeNumber: 2, displayLabel: null }), 'Том 2');
		assert.equal(formatVolumeLabel({ volumeNumber: 3, displayLabel: '   ' }), 'Том 3');
		assert.equal(formatVolumeLabel({ volumeNumber: 0, displayLabel: 'Спецвыпуск' }), 'Спецвыпуск');
		assert.equal(formatVolumeLabel({ volumeNumber: null, displayLabel: null }), '');
		assert.equal(formatVolumeLabel({ volumeNumber: null, displayLabel: 'Фанфик' }), 'Фанфик');
		assert.equal(formatVolumeLabel({ volumeNumber: 2, displayLabel: 'Том 2.5' }), 'Том 2.5');
		assert.equal(formatVolumeLabel(undefined), 'Том 1');
	});
});
