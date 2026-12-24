import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { mediaFieldFileName, mediaFieldMeta, mediaFieldPreviewClass } from './media-field';

describe('mediaFieldMeta', () => {
	it('maps the image kind to its titles and hint', () => {
		assert.deepEqual(mediaFieldMeta('image'), {
			openTitle: adminStrings.imageFieldOpenTitle,
			removeTitle: adminStrings.imageFieldRemoveTitle,
			emptyHint: adminStrings.r2ImageHint
		});
	});

	it('maps the video kind to its titles and hint', () => {
		assert.deepEqual(mediaFieldMeta('video'), {
			openTitle: adminStrings.videoFieldOpenTitle,
			removeTitle: adminStrings.videoFieldRemoveTitle,
			emptyHint: adminStrings.r2VideoHint
		});
	});
});

describe('mediaFieldPreviewClass', () => {
	it('keeps the narrow portrait frame only for image covers', () => {
		assert.equal(mediaFieldPreviewClass('image', 'cover'), 'h-24 w-16');
		assert.equal(mediaFieldPreviewClass('image', 'wide'), 'h-24 w-32');
		assert.equal(mediaFieldPreviewClass('video', 'cover'), 'h-24 w-32');
		assert.equal(mediaFieldPreviewClass('video', 'wide'), 'h-24 w-32');
	});
});

describe('mediaFieldFileName', () => {
	it('returns the decoded last path segment', () => {
		assert.equal(
			mediaFieldFileName('/audio/%D0%93%D0%BB%D0%B0%D0%B2%D0%B0%201.mp3'),
			'Глава 1.mp3'
		);
		assert.equal(
			mediaFieldFileName('https://cdn.example/books/test%20file.mp3?sign=1'),
			'test file.mp3'
		);
	});

	it('falls back to the source for an empty or undecodable url', () => {
		assert.equal(mediaFieldFileName(''), '');
		assert.equal(mediaFieldFileName('https://cdn.example/'), 'https://cdn.example/');
		assert.equal(mediaFieldFileName('/bad/%E0%A4%A.mp3'), '/bad/%E0%A4%A.mp3');
	});
});
