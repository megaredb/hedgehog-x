import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, formatVolumeLabel } from './format';

describe('format helpers', () => {
	it('formats byte sizes in Russian units', () => {
		assert.equal(formatBytes(0), '0 Б');
		assert.equal(formatBytes(512), '512 Б');
		assert.equal(formatBytes(1024 * 1024), '1.0 МБ');
		assert.equal(formatBytes(1.5 * 1024 * 1024 * 1024), '1.5 ГБ');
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
