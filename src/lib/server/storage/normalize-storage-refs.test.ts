import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	addReferencedKeys,
	collectReferencedKeys,
	collectReferencedKeysFromValues,
	mediaKeyFromString,
	REQUIRED_REFERENCE_TABLES
} from '../../../../scripts/normalize-storage-refs.mjs';

describe('normalize-storage reference selection', () => {
	it('extracts keys from canonical, encoded, absolute and raw storage paths', () => {
		assert.equal(
			mediaKeyFromString('/api/media/chapters/volume%201/chapter%20one.mp3'),
			'chapters/volume 1/chapter one.mp3'
		);
		assert.equal(
			mediaKeyFromString('https://example.test/api/media/volumes/cover.webp?x=1'),
			'volumes/cover.webp'
		);
		assert.equal(mediaKeyFromString('chapters/raw.mp3'), 'chapters/raw.mp3');
		assert.equal(mediaKeyFromString('/legacy/abc.webp'), 'legacy/abc.webp');
		assert.equal(mediaKeyFromString('https://external.test/other/file.mp3'), null);
		assert.equal(mediaKeyFromString('not a url'), null);
	});

	it('collects references from broadcast snapshots, notifications, deliveries and media_assets', () => {
		const keys = collectReferencedKeysFromValues([
			'/api/media/chapters/snapshot.mp3',
			'https://example.test/api/media/chapters/notification.webp',
			'https://example.test/api/media/chapters/delivery.webp',
			'chapters/catalogue-raw.mp3',
			'/api/media/volumes/volume-cover.webp',
			JSON.stringify({ imageUrl: '/api/media/chapters/site-page.webp' }),
			{ nested: ['/api/media/chapters/nested.webp'] }
		]);
		for (const key of [
			'chapters/snapshot.mp3',
			'chapters/notification.webp',
			'chapters/delivery.webp',
			'chapters/catalogue-raw.mp3',
			'volumes/volume-cover.webp',
			'chapters/site-page.webp',
			'chapters/nested.webp'
		]) {
			assert.ok(keys.has(key), `missing referenced key ${key}`);
		}
	});

	it('keeps every key from URL/text columns regardless of the owning table', () => {
		const out = new Set<string>();
		addReferencedKeys('/api/media/legacy/hash-picture.webp', out);
		assert.deepEqual([...out], ['legacy/hash-picture.webp']);
	});

	it('is fail-closed when the schema scan is incomplete', async () => {
		const fakeSql = Object.assign((parts: TemplateStringsArray | string, ...values: unknown[]) => {
			void values;
			if (typeof parts === 'string') return parts;
			const text = parts.join(' ');
			if (text.includes('information_schema.columns')) {
				return Promise.resolve([{ table_name: 'books', column_name: 'cover_url' }]);
			}
			return Promise.resolve([]);
		}, {});
		assert.ok(REQUIRED_REFERENCE_TABLES.includes('broadcast_items'));
		await assert.rejects(() => collectReferencedKeys(fakeSql), /Reference scan is incomplete/);
	});

	it('is fail-closed when a column query throws', async () => {
		const columns = REQUIRED_REFERENCE_TABLES.map((table) => ({
			table_name: table,
			column_name: table === 'media_assets' ? 'key' : 'cover_url'
		}));
		const fakeSql = (parts: TemplateStringsArray | string, ...values: unknown[]) => {
			void values;
			if (typeof parts === 'string') return parts;
			const text = parts.join(' ');
			if (text.includes('information_schema.columns')) return Promise.resolve(columns);
			return Promise.reject(new Error('permission denied'));
		};
		await assert.rejects(() => collectReferencedKeys(fakeSql), /permission denied/);
	});
});
