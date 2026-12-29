import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	GIF_UPLOAD_ERROR,
	STICKER_UPLOAD_ERROR,
	filterGifUploadFiles,
	filterStickerUploadFiles,
	gifTitleFromFileName,
	isGifUploadAllowed,
	isStickerUploadAllowed
} from './asset-upload';

describe('broadcast sticker upload validation', () => {
	it('accepts known sticker extensions regardless of case', () => {
		for (const name of ['a.webp', 'A.PNG', 'b.jpg', 'c.jpeg', 'd.tgs', 'e.WEBM']) {
			assert.equal(isStickerUploadAllowed({ name, type: '' }), true, name);
		}
	});

	it('accepts any image mime type even without a known extension', () => {
		assert.equal(isStickerUploadAllowed({ name: 'sticker.bin', type: 'image/png' }), true);
		assert.equal(isStickerUploadAllowed({ name: 'sticker', type: 'image/webp' }), true);
	});

	it('rejects video, audio and unknown files', () => {
		assert.equal(isStickerUploadAllowed({ name: 'clip.mp4', type: 'video/mp4' }), false);
		assert.equal(isStickerUploadAllowed({ name: 'notes.txt', type: 'text/plain' }), false);
		assert.equal(
			isStickerUploadAllowed({ name: 'sticker', type: 'application/octet-stream' }),
			false
		);
	});

	it('filters and keeps the original file order', () => {
		const files = [
			{ name: 'first.png', type: 'image/png' },
			{ name: 'skip.mp4', type: 'video/mp4' },
			{ name: 'second.webm', type: 'video/webm' },
			{ name: 'photo.bin', type: 'image/jpeg' }
		];
		assert.deepEqual(
			filterStickerUploadFiles(files).map((file) => file.name),
			['first.png', 'second.webm', 'photo.bin']
		);
	});

	it('keeps the user-facing upload copy', () => {
		assert.equal(STICKER_UPLOAD_ERROR, 'Для стикеров подходят webp/png/jpg, .tgs и .webm');
	});
});

describe('broadcast GIF upload validation', () => {
	it('accepts only mp4, webm, mov and m4v', () => {
		for (const name of ['a.mp4', 'B.WEBM', 'c.mov', 'd.m4v']) {
			assert.equal(isGifUploadAllowed({ name }), true, name);
		}
		for (const name of ['a.gif', 'b.webp', 'c.png', 'clip.mkv', 'clip']) {
			assert.equal(isGifUploadAllowed({ name }), false, name);
		}
	});

	it('filters GIF files and keeps the original order', () => {
		const files = [{ name: 'one.mp4' }, { name: 'skip.png' }, { name: 'two.webm' }];
		assert.deepEqual(
			filterGifUploadFiles(files).map((file) => file.name),
			['one.mp4', 'two.webm']
		);
	});

	it('keeps the user-facing upload copy', () => {
		assert.equal(GIF_UPLOAD_ERROR, 'Для GIF подходят mp4/webm');
	});
});

describe('gifTitleFromFileName', () => {
	it('strips the extension and keeps dots inside the name', () => {
		assert.equal(gifTitleFromFileName('clip.mp4'), 'clip');
		assert.equal(gifTitleFromFileName('my.clip.webm'), 'my.clip');
		assert.equal(gifTitleFromFileName('Без расширения'), 'Без расширения');
	});

	it('falls back to GIF for empty or extension-only names', () => {
		assert.equal(gifTitleFromFileName('.mp4'), 'GIF');
		assert.equal(gifTitleFromFileName(''), 'GIF');
	});

	it('truncates the derived title to 120 characters', () => {
		assert.equal(gifTitleFromFileName('x'.repeat(130) + '.mp4').length, 120);
	});
});
