import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { configureMediaProxy, PRIMARY_CDN_HOST } from '$lib/shared/lib/utils/mirror';
import {
	mediaThumbUrl,
	showcaseMediaKey,
	showcasePreloadHref,
	showcaseSrcset
} from '$lib/features/client/showcase-image';

describe('showcase-image & universal media resize URLs', () => {
	beforeEach(() => configureMediaProxy(true));
	afterEach(() => configureMediaProxy(false));

	it('extracts storage keys for any /api/media/ image folder', () => {
		assert.equal(showcaseMediaKey('/api/media/home/hero.webp'), 'home/hero.webp');
		assert.equal(
			showcaseMediaKey('/api/media/illustrations/scene%201.png'),
			'illustrations/scene 1.png'
		);
		assert.equal(showcaseMediaKey('/api/media/library/cover.jpg'), 'library/cover.jpg');
		assert.equal(showcaseMediaKey('/api/media/audio/ch1.mp3'), null);
		assert.equal(showcaseMediaKey('https://evil.example/api/media/home/hero.webp'), null);
		assert.equal(showcaseMediaKey('/api/media/../secret.png'), null);
		assert.equal(showcaseMediaKey('/api/media/%2e%2e/secret.png'), null);
	});

	it('generates thumbnail and responsive srcset URLs across folders without double-encoding', () => {
		assert.equal(
			mediaThumbUrl('/api/media/illustrations/art.webp', 480, 'webp'),
			'/api/media/illustrations/art.webp?w=480&f=webp'
		);
		assert.equal(
			mediaThumbUrl('/api/media/overlord/%D0%A2%D0%BE%D0%BC%208/preview.jpg', 480, 'webp'),
			'/api/media/overlord/%D0%A2%D0%BE%D0%BC%208/preview.jpg?w=480&f=webp'
		);
		assert.equal(mediaThumbUrl('/uploads/local.png'), '/uploads/local.png');
		assert.equal(
			showcasePreloadHref('/api/media/home/hero.webp'),
			'/api/media/home/hero.webp?w=1440&f=avif'
		);
		const srcset = showcaseSrcset('/api/media/books/cover.webp', 'webp');
		assert.ok(srcset?.includes('/api/media/books/cover.webp?w=640&f=webp 640w'));
		assert.ok(srcset?.includes('/api/media/books/cover.webp?w=1920&f=webp 1920w'));
	});

	it('does not emit /api/media URLs when the site proxy is disabled', () => {
		configureMediaProxy(false);
		assert.equal(
			mediaThumbUrl('/api/media/home/hero.webp', 480, 'webp'),
			`https://${PRIMARY_CDN_HOST}/home/hero.webp`
		);
		assert.equal(showcasePreloadHref('/api/media/home/hero.webp'), null);
		assert.equal(showcaseSrcset('/api/media/home/hero.webp', 'avif'), undefined);
	});
});
