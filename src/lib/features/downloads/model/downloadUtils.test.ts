import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	parseContentLength,
	hasEnoughDownloadSpace,
	hasEnoughQuotaForDownload,
	exceedsDownloadLimit,
	MAX_DOWNLOAD_BYTES,
	buildCorsUrl
} from '$lib/features/downloads/model/downloadUtils';

test('parseContentLength accepts only positive integers', () => {
	assert.equal(parseContentLength('1024'), 1024);
	assert.equal(parseContentLength(null), 0);
	assert.equal(parseContentLength(''), 0);
	assert.equal(parseContentLength('0'), 0);
	assert.equal(parseContentLength('-5'), 0);
	assert.equal(parseContentLength('garbage'), 0);
});

test('hasEnoughDownloadSpace keeps the reserve', () => {
	assert.equal(hasEnoughDownloadSpace(1000, 100, 50), true);
	assert.equal(hasEnoughDownloadSpace(100, 100, 50), false);
	assert.equal(hasEnoughDownloadSpace(Number.NaN, 100), true);
});

test('MAX_DOWNLOAD_BYTES matches the server audio limit and flags oversized sizes', () => {
	assert.equal(MAX_DOWNLOAD_BYTES, 500 * 1024 * 1024);
	assert.equal(exceedsDownloadLimit(0), false);
	assert.equal(exceedsDownloadLimit(MAX_DOWNLOAD_BYTES), false);
	assert.equal(exceedsDownloadLimit(MAX_DOWNLOAD_BYTES + 1), true);
	assert.equal(exceedsDownloadLimit(Number.NaN), false);
});

test('hasEnoughQuotaForDownload checks fresh profiles with usage=0', () => {
	// 200 MiB quota, fresh profile: 60 MiB file + 50 MiB reserve fits.
	assert.equal(
		hasEnoughQuotaForDownload({ quota: 200 * 1024 * 1024, usage: 0 }, 60 * 1024 * 1024),
		true
	);
	// 100 MiB quota, fresh profile: 60 MiB file + 50 MiB reserve does NOT fit.
	// The old `estimate.quota && estimate.usage` guard skipped this check entirely.
	assert.equal(
		hasEnoughQuotaForDownload({ quota: 100 * 1024 * 1024, usage: 0 }, 60 * 1024 * 1024),
		false
	);
	assert.equal(
		hasEnoughQuotaForDownload(
			{ quota: 100 * 1024 * 1024, usage: 70 * 1024 * 1024 },
			20 * 1024 * 1024
		),
		false
	);
	// usage missing is treated as 0, but a missing quota stays unknown (allow).
	assert.equal(hasEnoughQuotaForDownload({ quota: 200 * 1024 * 1024 }, 60 * 1024 * 1024), true);
	assert.equal(hasEnoughQuotaForDownload(null, MAX_DOWNLOAD_BYTES), true);
	assert.equal(hasEnoughQuotaForDownload({ quota: undefined, usage: 5 }, MAX_DOWNLOAD_BYTES), true);
});

test('buildCorsUrl preserves the URL and adds the marker', () => {
	const result = buildCorsUrl('/audio/a.mp3?x=1', 'https://hedgehog-inc.localhost');
	assert.equal(result, 'https://hedgehog-inc.localhost/audio/a.mp3?x=1&_cors=1');
});
