import test from 'node:test';
import assert from 'node:assert/strict';
import { showcaseMediaKey, showcasePreloadHref, showcaseSrcset } from './showcase-image';

test('showcase image key accepts R2 home URLs and the media proxy', () => {
	assert.equal(
		showcaseMediaKey('https://files.hedgehog-inc.one/home/overlord-1.webp'),
		'home/overlord-1.webp'
	);
	assert.equal(
		showcaseMediaKey('https://dev.hedgehog-inc.one/api/media/home/overlord-1.webp'),
		'home/overlord-1.webp'
	);
	assert.equal(showcaseMediaKey('https://example.com/other.jpg'), null);
});

test('showcase srcset uses the media proxy widths and format', () => {
	const srcset = showcaseSrcset('https://files.hedgehog-inc.one/home/a.webp', 'avif');
	assert.ok(srcset?.includes('/api/media/home/a.webp?w=640&f=avif 640w'));
	assert.ok(srcset?.includes('/api/media/home/a.webp?w=1920&f=avif 1920w'));
	assert.equal(showcaseSrcset(null, 'webp'), undefined);
	assert.equal(
		showcasePreloadHref('https://files.hedgehog-inc.one/home/a.webp'),
		'/api/media/home/a.webp?w=1440&f=avif'
	);
});
