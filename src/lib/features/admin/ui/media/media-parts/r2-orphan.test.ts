import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	isOrphanScanStale,
	isOrphanScope,
	orphanCleanupConfirmDescription,
	orphanCleanupSuccessMessage,
	orphanScopeLabel
} from './r2-orphan';

describe('r2 orphan scope helpers', () => {
	it('labels both scopes', () => {
		assert.equal(orphanScopeLabel('all'), 'все папки бакета');
		assert.equal(orphanScopeLabel('user_uploads'), 'только avatars/ и broadcasts/');
		assert.equal(orphanScopeLabel('anything'), 'все папки бакета');
	});

	it('accepts only known scope values', () => {
		assert.equal(isOrphanScope('all'), true);
		assert.equal(isOrphanScope('user_uploads'), true);
		assert.equal(isOrphanScope('missing'), false);
	});
});

describe('r2 orphan cleanup confirmation', () => {
	const scan = {
		scope: 'all',
		minAgeHours: 24,
		totalCount: 3,
		totalBytes: 2048
	};

	it('detects a stale scan after switching the scope', () => {
		assert.equal(isOrphanScanStale(null, 'all'), true);
		assert.equal(isOrphanScanStale(scan, 'all'), false);
		assert.equal(isOrphanScanStale(scan, 'user_uploads'), true);
	});

	it('describes the confirmation with the scan numbers', () => {
		const text = orphanCleanupConfirmDescription(scan, 'all');
		assert.match(text, /все папки бакета/);
		assert.match(text, /старше 24 ч: 3/);
		assert.match(text, /2\.0 КБ/);
	});

	it('falls back to the current scope and defaults without a scan', () => {
		const text = orphanCleanupConfirmDescription(null, 'user_uploads');
		assert.match(text, /только avatars\/ и broadcasts\//);
		assert.match(text, /старше 24 ч: 0/);
	});

	it('formats the cleanup success toast', () => {
		assert.equal(orphanCleanupSuccessMessage(2, 1024), 'Удалено: 2 (1.0 КБ)');
		assert.equal(orphanCleanupSuccessMessage(0, 0), 'Удалено: 0 (0 Б)');
	});
});
