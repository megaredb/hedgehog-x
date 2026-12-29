import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	collectPublicMediaKeysFromUrls,
	createPublicMediaKeyChecker
} from '$lib/server/storage/media-access';

describe('collectPublicMediaKeysFromUrls', () => {
	it('normalizes canonical, encoded, upload and allowed CDN URLs into keys', () => {
		const keys = collectPublicMediaKeysFromUrls(
			[
				'/api/media/books/cover.webp',
				'/api/media/audio/%D0%A2%D0%BE%D0%BC%201/ch1.mp3?x=1',
				'/uploads/avatars/u-1/a.webp',
				'https://files.example.test/illustrations/art%201.png#hash',
				'https://evil.example/books/secret.webp',
				'/api/media/../secret.webp',
				null,
				''
			],
			new Set(['https://files.example.test'])
		);
		assert.deepEqual(
			[...keys].sort(),
			[
				'avatars/u-1/a.webp',
				'books/cover.webp',
				'illustrations/art 1.png',
				'audio/Том 1/ch1.mp3'
			].sort()
		);
	});
});

describe('createPublicMediaKeyChecker', () => {
	it('caches the snapshot for the TTL and then reloads', async () => {
		let loads = 0;
		let current = new Set(['books/a.webp']);
		let now = 1_000;
		const isPublic = createPublicMediaKeyChecker({
			load: async () => {
				loads += 1;
				return current;
			},
			ttlMs: 100,
			now: () => now
		});

		assert.equal(await isPublic('books/a.webp'), true);
		assert.equal(await isPublic('books/other.webp'), false);
		assert.equal(loads, 1);

		current = new Set(['books/a.webp', 'books/other.webp']);
		assert.equal(await isPublic('books/other.webp'), false);
		assert.equal(loads, 1);

		now += 101;
		assert.equal(await isPublic('books/other.webp'), true);
		assert.equal(loads, 2);
	});

	it('shares one in-flight load across concurrent checks', async () => {
		let loads = 0;
		let release!: (keys: Set<string>) => void;
		const pending = new Promise<Set<string>>((resolve) => {
			release = resolve;
		});
		const isPublic = createPublicMediaKeyChecker({
			load: () => {
				loads += 1;
				return pending;
			},
			ttlMs: 100
		});

		const first = isPublic('books/a.webp');
		const second = isPublic('books/b.webp');
		assert.equal(loads, 1);
		release(new Set(['books/a.webp']));
		assert.deepEqual(await Promise.all([first, second]), [true, false]);
		assert.equal(loads, 1);
	});

	it('fails closed and retries after a loader error', async () => {
		let loads = 0;
		const isPublic = createPublicMediaKeyChecker({
			load: async () => {
				loads += 1;
				if (loads === 1) throw new Error('db down');
				return new Set(['books/a.webp']);
			},
			ttlMs: 100
		});

		assert.equal(await isPublic('books/a.webp'), false);
		assert.equal(await isPublic('books/a.webp'), true);
		assert.equal(loads, 2);
	});

	it('rejects empty keys without loading', async () => {
		let loads = 0;
		const isPublic = createPublicMediaKeyChecker({
			load: async () => {
				loads += 1;
				return new Set(['books/a.webp']);
			}
		});
		assert.equal(await isPublic(''), false);
		assert.equal(loads, 0);
	});
});
