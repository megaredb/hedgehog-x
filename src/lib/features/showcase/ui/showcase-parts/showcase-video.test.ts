import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	nextShowcaseVideoCandidate,
	sameOriginVideoCandidate,
	showcaseImageStyle,
	showcaseVideoSource,
	showcaseVideoStyle
} from './showcase-video';

describe('showcase media placement styles', () => {
	it('files defaults at the centre', () => {
		assert.equal(
			showcaseImageStyle({}),
			'--home-image-portrait: 50% 50%; --home-image-landscape: 50% 50%;'
		);
		assert.equal(
			showcaseVideoStyle({}),
			'--home-video-portrait: 50% 50%; --home-video-landscape: 50% 50%;'
		);
	});

	it('uses the per-orientation crop values', () => {
		assert.equal(
			showcaseImageStyle({
				bgImagePortraitX: 20,
				bgImagePortraitY: 30,
				bgImageLandscapeX: 70,
				bgImageLandscapeY: 80
			}),
			'--home-image-portrait: 20% 30%; --home-image-landscape: 70% 80%;'
		);
		assert.equal(
			showcaseVideoStyle({
				bgVideoPortraitX: 10,
				bgVideoPortraitY: 0,
				bgVideoLandscapeX: 90,
				bgVideoLandscapeY: 100
			}),
			'--home-video-portrait: 10% 0%; --home-video-landscape: 90% 100%;'
		);
	});
});

describe('nextShowcaseVideoCandidate', () => {
	it('moves to the next mirror', () => {
		assert.equal(nextShowcaseVideoCandidate(undefined, 3), 1);
		assert.equal(nextShowcaseVideoCandidate(1, 3), 2);
	});

	it('returns null after the last mirror', () => {
		assert.equal(nextShowcaseVideoCandidate(2, 3), null);
		assert.equal(nextShowcaseVideoCandidate(0, 1), null);
		assert.equal(nextShowcaseVideoCandidate(undefined, 1), null);
	});
});

describe('showcaseVideoSource', () => {
	it('uses the current mirror candidate', () => {
		assert.equal(showcaseVideoSource(['cdn-1', 'cdn-2'], 1, true, 'local'), 'cdn-2');
	});

	it('falls back to the first candidate for an unknown index', () => {
		assert.equal(showcaseVideoSource(['cdn-1', 'cdn-2'], 9, true, undefined), 'cdn-1');
		assert.equal(showcaseVideoSource(['cdn-1'], undefined, true, undefined), 'cdn-1');
	});

	it('prefers the same-origin candidate while offline', () => {
		assert.equal(
			showcaseVideoSource(['https://cdn/1', '/media/1'], 1, false, '/media/1'),
			'/media/1'
		);
	});

	it('returns an empty string without candidates', () => {
		assert.equal(showcaseVideoSource([], 0, true, undefined), '');
		assert.equal(showcaseVideoSource([], 0, false, undefined), '');
	});
});

describe('sameOriginVideoCandidate', () => {
	it('resolves relative candidates against the current page', () => {
		assert.equal(
			sameOriginVideoCandidate(
				['https://cdn.example/a.mp4', '/media/a.mp4'],
				'https://site.test',
				'https://site.test/books/1'
			),
			'/media/a.mp4'
		);
	});

	it('returns undefined when only cross-origin candidates exist', () => {
		assert.equal(
			sameOriginVideoCandidate(
				['https://cdn.example/a.mp4'],
				'https://site.test',
				'https://site.test/books/1'
			),
			undefined
		);
	});

	it('skips unparsable candidates instead of throwing', () => {
		assert.equal(
			sameOriginVideoCandidate(
				['http://[broken', '/media/a.mp4'],
				'https://site.test',
				'https://site.test/'
			),
			'/media/a.mp4'
		);
	});
});
