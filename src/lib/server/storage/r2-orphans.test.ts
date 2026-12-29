import test from 'node:test';
import assert from 'node:assert/strict';
import {
	ORPHAN_MIN_AGE_MS,
	buildKeyLikePatterns,
	escapeSqlLike,
	extractStringValues,
	hasMatchingNormalizedKey,
	selectOrphanUserUploads
} from '$lib/server/storage/r2-orphans';

test('selectOrphanUserUploads keeps only unreferenced user uploads older than 24h', () => {
	const nowMs = Date.UTC(2026, 11, 12, 12, 0, 0);
	const oldMs = nowMs - ORPHAN_MIN_AGE_MS - 60_000;
	const olderMs = oldMs - 3_600_000;
	const freshMs = nowMs - ORPHAN_MIN_AGE_MS + 60_000;

	const result = selectOrphanUserUploads(
		[
			{ key: 'avatars/orphan-newer.webp', size: 1200, lastModifiedMs: oldMs },
			{ key: 'broadcasts/orphan-oldest.webp', size: 2400, lastModifiedMs: olderMs },
			// Duplicate key should be deduplicated
			{ key: 'broadcasts/orphan-oldest.webp', size: 2400, lastModifiedMs: olderMs },
			// Referenced files must never be selected
			{ key: 'avatars/used.webp', size: 5000, lastModifiedMs: olderMs },
			{ key: 'broadcasts/used-cover.webp', size: 5000, lastModifiedMs: olderMs },
			// Non-user upload prefixes must never be selected
			{ key: 'books/unreferenced.webp', size: 9000, lastModifiedMs: olderMs },
			{ key: 'volumes/unreferenced.webp', size: 9000, lastModifiedMs: olderMs },
			{ key: 'illustrations/unreferenced.webp', size: 9000, lastModifiedMs: olderMs },
			{ key: 'site/unreferenced.webp', size: 9000, lastModifiedMs: olderMs },
			// Younger than 24h must be skipped
			{ key: 'avatars/fresh.webp', size: 1000, lastModifiedMs: freshMs },
			// Missing mtime must be skipped
			{ key: 'broadcasts/unknown-mtime.webp', size: 1000, lastModifiedMs: null }
		],
		new Set(['avatars/used.webp', 'broadcasts/used-cover.webp']),
		nowMs,
		ORPHAN_MIN_AGE_MS
	);

	assert.equal(result.totalCount, 2);
	assert.equal(result.avatarCount, 1);
	assert.equal(result.broadcastCount, 1);
	assert.equal(result.totalBytes, 3600);
	assert.deepEqual(
		result.orphans.map((item) => item.key),
		['broadcasts/orphan-oldest.webp', 'avatars/orphan-newer.webp']
	);
});

test('extractStringValues recursively collects trimmed strings up to depth 10', () => {
	const collected = extractStringValues({
		empty: '   ',
		num: 42,
		banner: ' /api/media/library/banner.webp ',
		nested: [{ imageUrl: 'https://cdn.example.com/site/hero.webp', items: [null, 'library/a.png'] }]
	});

	assert.equal(collected.has('/api/media/library/banner.webp'), true);
	assert.equal(collected.has('https://cdn.example.com/site/hero.webp'), true);
	assert.equal(collected.has('library/a.png'), true);
	assert.equal(collected.size, 3);

	let deep: Record<string, unknown> = { value: 'too-deep' };
	for (let i = 0; i < 12; i += 1) {
		deep = { child: deep };
	}
	assert.equal(extractStringValues(deep).has('too-deep'), false);
});

test('escapeSqlLike and buildKeyLikePatterns escape wildcards and build encoded variants', () => {
	assert.equal(escapeSqlLike('avatars/100%_test\\a.webp'), 'avatars/100\\%\\_test\\\\a.webp');

	const patterns = buildKeyLikePatterns('library/мой файл+1%.webp');
	assert.equal(patterns.includes('%library/мой файл+1\\%.webp%'), true);
	assert.equal(
		patterns.includes(`%${escapeSqlLike(encodeURI('library/мой файл+1%.webp'))}%`),
		true
	);
	assert.equal(
		patterns.includes(
			`%${escapeSqlLike('library/мой файл+1%.webp'.split('/').map(encodeURIComponent).join('/'))}%`
		),
		true
	);
});

test('hasMatchingNormalizedKey matches URL variants and rejects prefix collisions or unknown origins', () => {
	const allowed = new Set(['https://cdn.example.com', 'https://ru.cdn.example.com']);
	const targetKey = 'books/book-1/cover 1.webp';

	assert.equal(
		hasMatchingNormalizedKey(['/api/media/books/book-1/cover%201.webp'], targetKey, allowed),
		true
	);
	assert.equal(
		hasMatchingNormalizedKey(['/uploads/books/book-1/cover 1.webp?v=2'], targetKey, allowed),
		true
	);
	assert.equal(
		hasMatchingNormalizedKey(
			['https://ru.cdn.example.com/books/book-1/cover%201.webp#top'],
			targetKey,
			allowed
		),
		true
	);
	assert.equal(hasMatchingNormalizedKey(['books/book-1/cover 1.webp'], targetKey, allowed), true);

	assert.equal(
		hasMatchingNormalizedKey(['books/book-1/cover 1.webp.bak'], targetKey, allowed),
		false
	);
	assert.equal(
		hasMatchingNormalizedKey(
			['https://evil.example.com/books/book-1/cover%201.webp'],
			targetKey,
			allowed
		),
		false
	);
});

test('selectOrphanUserUploads with scope=all includes unreferenced content folders older than 24h', () => {
	const nowMs = Date.UTC(2026, 11, 12, 12, 0, 0);
	const oldMs = nowMs - ORPHAN_MIN_AGE_MS - 60_000;
	const result = selectOrphanUserUploads(
		[
			{ key: 'books/unused.webp', size: 3000, lastModifiedMs: oldMs },
			{ key: 'illustrations/used.webp', size: 4000, lastModifiedMs: oldMs },
			{ key: 'avatars/orphan.webp', size: 1000, lastModifiedMs: oldMs }
		],
		new Set(['illustrations/used.webp']),
		nowMs,
		ORPHAN_MIN_AGE_MS,
		'all'
	);
	assert.equal(result.totalCount, 2);
	assert.equal(result.otherCount, 1);
	assert.equal(result.avatarCount, 1);
	assert.deepEqual(
		result.orphans.map((o) => o.key),
		['books/unused.webp', 'avatars/orphan.webp']
	);
});
