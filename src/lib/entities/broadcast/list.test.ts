import test from 'node:test';
import assert from 'node:assert/strict';
import {
	BROADCAST_LIST_PREVIEW_LIMIT,
	broadcastItemLabel,
	broadcastItemsDuration,
	broadcastSearchPattern,
	escapeBroadcastSearch,
	getBroadcastItemsView,
	normalizeBroadcastSearch,
	resolveBroadcastItem,
	type BroadcastListItemSnapshot
} from '$lib/entities/broadcast/list';

function item(
	overrides: Partial<BroadcastListItemSnapshot> & { id: string }
): BroadcastListItemSnapshot {
	return {
		position: 0,
		chapterId: `c-${overrides.id}`,
		versionId: 'default',
		title: `Глава ${overrides.id}`,
		chapterNumber: 1,
		volumeId: 'v1',
		volumeTitle: 'Том 1',
		bookId: 'b1',
		bookTitle: 'Книга 1',
		durationSeconds: 600,
		...overrides
	};
}

test('normalizeBroadcastSearch trims, collapses spaces and bounds the query', () => {
	assert.equal(normalizeBroadcastSearch(null), '');
	assert.equal(normalizeBroadcastSearch(42), '');
	assert.equal(normalizeBroadcastSearch('  том   1  '), 'том 1');
	assert.equal(normalizeBroadcastSearch('x'.repeat(200)).length, 80);
});

test('broadcastSearchPattern escapes LIKE wildcards and ignores an empty query', () => {
	assert.equal(broadcastSearchPattern('   '), null);
	assert.equal(escapeBroadcastSearch('100%_\\'), '100\\%\\_\\\\');
	assert.equal(broadcastSearchPattern(' 100%_ '), '%100\\%\\_%');
});

test('resolveBroadcastItem prefers currentItemId and falls back to the first position', () => {
	const items = [
		item({ id: 'third', position: 2 }),
		item({ id: 'first', position: 0 }),
		item({ id: 'second', position: 1 })
	];
	assert.equal(resolveBroadcastItem(items, 'second')?.id, 'second');
	assert.equal(resolveBroadcastItem(items, 'missing')?.id, 'first');
	assert.equal(resolveBroadcastItem(items, null)?.id, 'first');
	assert.equal(resolveBroadcastItem([], 'anything'), null);
});

test('getBroadcastItemsView keeps one card aggregate: count, ordered preview, total duration', () => {
	const items = [
		item({ id: 'c3', position: 2, durationSeconds: 300 }),
		item({ id: 'c1', position: 0, durationSeconds: 100 }),
		item({ id: 'c2', position: 1, durationSeconds: 200 }),
		item({ id: 'c4', position: 3, durationSeconds: 400 })
	];
	const view = getBroadcastItemsView(items, 'c2');
	assert.equal(view.count, 4);
	assert.equal(view.current?.id, 'c2');
	assert.deepEqual(
		view.preview.map((entry) => entry.id),
		['c1', 'c2', 'c3']
	);
	assert.equal(view.preview.length, BROADCAST_LIST_PREVIEW_LIMIT);
	assert.equal(view.hiddenCount, 1);
	assert.equal(view.durationSeconds, 1000);
	assert.equal(
		broadcastItemsDuration([
			{ durationSeconds: -5 },
			{ durationSeconds: Number.NaN },
			{ durationSeconds: 30 }
		]),
		30
	);
});

test('broadcastItemLabel joins the snapshot book, volume and chapter', () => {
	assert.equal(
		broadcastItemLabel(item({ id: 'c1', bookTitle: 'Книга', volumeTitle: 'Том', title: 'Глава' })),
		'Книга · Том · Глава'
	);
});
