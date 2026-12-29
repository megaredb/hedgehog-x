import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { decode } from 'blurhash';
import {
	uploadImage,
	uploadAudio,
	deleteFromStorage,
	audioContentTypeForExt,
	videoContentTypeForExt,
	resolveLocalUploadPath,
	extractStorageKey,
	isUserUploadKey,
	parseR2DeleteAllowed,
	isSafeMultipartKey,
	resolveMultipartTarget,
	StorageValidationError
} from '$lib/server/storage/r2';

const r2Configured = Boolean(process.env.R2_ACCESS_KEY_ID && process.env.R2_BUCKET_NAME);
const testUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hedgehog-uploads-'));
process.env.LOCAL_UPLOAD_DIR = testUploadDir;

after(() => fs.rmSync(testUploadDir, { recursive: true, force: true }));

// Unit tests must not upload to a real bucket or leave files in static/uploads.
describe('R2 & Image Processing Storage Service', { skip: r2Configured }, () => {
	it('converts an image buffer to webp and computes a valid blurhash', async () => {
		// Create a 100x100 test PNG image
		const sampleBuffer = await sharp({
			create: {
				width: 100,
				height: 100,
				channels: 4,
				background: { r: 255, g: 100, b: 50, alpha: 1 }
			}
		})
			.png()
			.toBuffer();

		const result = await uploadImage(sampleBuffer, { folder: 'test' });

		assert.ok(result.url.endsWith('.webp'), 'Image URL should end with .webp');
		assert.ok(result.blurhash.length > 5, 'Blurhash should be generated');
		assert.strictEqual(typeof result.themeColor, 'string', 'Theme color should be extracted');

		// Check if blurhash decodes without error
		const decodedPixels = decode(result.blurhash, 32, 32);
		assert.strictEqual(decodedPixels.length, 32 * 32 * 4);

		// Clean up uploaded file
		await deleteFromStorage(result.url);
	});

	it('uploads audio buffer correctly', async () => {
		const sampleAudio = Buffer.from('RIFF mock audio buffer data');
		const result = await uploadAudio(sampleAudio, {
			originalFilename: 'test.mp3',
			folder: 'test-audio'
		});

		assert.ok(result.url.endsWith('.mp3'), 'Audio URL should end with .mp3');

		// Clean up
		await deleteFromStorage(result.url);
	});

	it('does not duplicate filenamePrefix on local image fallback', async () => {
		const sampleBuffer = await sharp({
			create: {
				width: 16,
				height: 16,
				channels: 4,
				background: { r: 10, g: 20, b: 30, alpha: 1 }
			}
		})
			.png()
			.toBuffer();

		const result = await uploadImage(sampleBuffer, {
			folder: 'test-prefix',
			filenamePrefix: 'cover'
		});
		const expectedFile = path.join(testUploadDir, result.key);
		assert.ok(fs.existsSync(expectedFile), `Expected file at ${expectedFile}`);
		assert.strictEqual(await deleteFromStorage(result.url), true);
		assert.ok(!fs.existsSync(expectedFile));
	});

	it('blocks path traversal on local upload and delete', async () => {
		const outsideFile = path.join(os.tmpdir(), `hedgehog-outside-${Date.now()}.txt`);
		fs.writeFileSync(outsideFile, 'do-not-delete');
		try {
			const relTraversal = path.relative(testUploadDir, outsideFile).split(path.sep).join('/');
			assert.strictEqual(resolveLocalUploadPath(testUploadDir, relTraversal), null);
			assert.strictEqual(resolveLocalUploadPath(testUploadDir, '/etc/passwd'), null);
			assert.strictEqual(resolveLocalUploadPath(testUploadDir, 'a/../../b.txt'), null);
			assert.strictEqual(await deleteFromStorage(relTraversal), false);
			assert.strictEqual(await deleteFromStorage(outsideFile), false);
			assert.strictEqual(await deleteFromStorage('https://evil.example/books/a.webp'), false);
			assert.ok(fs.existsSync(outsideFile), 'Outside file must not be deleted');

			const sampleAudio = Buffer.from('RIFF mock audio buffer data');
			await assert.rejects(
				() => uploadAudio(sampleAudio, { folder: '../escape', originalFilename: 'x.mp3' }),
				StorageValidationError
			);
		} finally {
			fs.rmSync(outsideFile, { force: true });
		}
	});

	it('maps audio and video extensions to strict allowlisted content types', () => {
		assert.strictEqual(audioContentTypeForExt('.mp3'), 'audio/mpeg');
		assert.strictEqual(audioContentTypeForExt('.ogg'), 'audio/ogg');
		assert.strictEqual(audioContentTypeForExt('.html'), 'audio/mpeg');
		assert.strictEqual(videoContentTypeForExt('.webm'), 'video/webm');
		assert.strictEqual(videoContentTypeForExt('.svg'), 'video/mp4');
	});
});

describe('R2 storage key extraction and user upload classification', () => {
	it('classifies only avatars/ and broadcasts/ as user upload keys', () => {
		assert.strictEqual(isUserUploadKey('avatars/u-1/photo.webp'), true);
		assert.strictEqual(isUserUploadKey('broadcasts/covers/cover.webp'), true);
		assert.strictEqual(isUserUploadKey('books/cover.webp'), false);
		assert.strictEqual(isUserUploadKey('volumes/v-1.webp'), false);
		assert.strictEqual(isUserUploadKey('illustrations/i-1.webp'), false);
		assert.strictEqual(isUserUploadKey('site/hero.webp'), false);
		assert.strictEqual(isUserUploadKey(''), false);
		assert.strictEqual(isUserUploadKey('../avatars/u-1.webp'), false);
	});

	it('extracts valid keys from relative paths, local URLs, media proxy URLs, and allowed origins', () => {
		const origins = new Set(['https://cdn.example.com', 'https://ru.cdn.example.com']);

		assert.strictEqual(extractStorageKey('avatars/u-1/a.webp', origins), 'avatars/u-1/a.webp');
		assert.strictEqual(
			extractStorageKey('/uploads/broadcasts/c/cover.webp?v=1', origins),
			'broadcasts/c/cover.webp'
		);
		assert.strictEqual(
			extractStorageKey('/api/media/avatars/u-1/my%20avatar.webp#hash', origins),
			'avatars/u-1/my avatar.webp'
		);
		assert.strictEqual(
			extractStorageKey('https://cdn.example.com/broadcasts/1/cover%202.webp?proxy=1', origins),
			'broadcasts/1/cover 2.webp'
		);
	});

	it('rejects unknown origins, empty allowedOrigins for HTTP URLs, traversal, and control paths', () => {
		const origins = new Set(['https://cdn.example.com']);

		assert.strictEqual(extractStorageKey('https://evil.example.com/avatars/a.webp', origins), null);
		assert.strictEqual(extractStorageKey('https://cdn.example.com/avatars/a.webp'), null);
		assert.strictEqual(
			extractStorageKey('https://cdn.example.com/avatars/a.webp', new Set()),
			null
		);
		assert.strictEqual(extractStorageKey('../avatars/a.webp', origins), null);
		assert.strictEqual(extractStorageKey('/uploads/../etc/passwd', origins), null);
		assert.strictEqual(extractStorageKey('avatars\\u-1\\a.webp', origins), null);
		assert.strictEqual(extractStorageKey('avatars/u-1/a\0.webp', origins), null);
		assert.strictEqual(extractStorageKey('/static/avatars/a.webp', origins), null);
	});

	it('defaults R2 delete guard to false in dev and true in production, with env overrides', () => {
		assert.strictEqual(parseR2DeleteAllowed(undefined, false), false);
		assert.strictEqual(parseR2DeleteAllowed('', false), false);
		assert.strictEqual(parseR2DeleteAllowed('invalid', false), false);
		assert.strictEqual(parseR2DeleteAllowed(undefined, true), true);
		assert.strictEqual(parseR2DeleteAllowed('', true), true);
		assert.strictEqual(parseR2DeleteAllowed('invalid', true), true);

		assert.strictEqual(parseR2DeleteAllowed('true', false), true);
		assert.strictEqual(parseR2DeleteAllowed(' 1 ', false), true);
		assert.strictEqual(parseR2DeleteAllowed('TRUE', false), true);
		assert.strictEqual(parseR2DeleteAllowed('false', true), false);
		assert.strictEqual(parseR2DeleteAllowed('0', true), false);
		assert.strictEqual(parseR2DeleteAllowed('FALSE', true), false);
	});
});

describe('R2 multipart upload key and target validation', () => {
	it('accepts only generated folder/uuid.ext keys in allowed media folders', () => {
		assert.strictEqual(isSafeMultipartKey('audio/123e4567-e89b-12d3-a456-426614174000.mp3'), true);
		assert.strictEqual(isSafeMultipartKey('video/123e4567-e89b-12d3-a456-426614174000.mp4'), true);
		assert.strictEqual(
			isSafeMultipartKey('documents/123e4567-e89b-12d3-a456-426614174000.pdf'),
			true
		);

		assert.strictEqual(isSafeMultipartKey('evil/123e4567-e89b-12d3-a456-426614174000.mp3'), false);
		assert.strictEqual(
			isSafeMultipartKey('../audio/123e4567-e89b-12d3-a456-426614174000.mp3'),
			false
		);
		assert.strictEqual(isSafeMultipartKey('audio/custom-name.mp3'), false);
		assert.strictEqual(isSafeMultipartKey(''), false);
	});

	it('validates multipart audio/video/document targets, sizes, and magic bytes', () => {
		const audioTarget = resolveMultipartTarget({
			type: 'audio',
			folder: 'audio',
			originalName: 'chapter-180mb.mp3',
			totalSize: 180 * 1024 * 1024,
			maxBytes: 500 * 1024 * 1024,
			headBytes: Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00\x00\x00')
		});
		assert.strictEqual(audioTarget.contentType, 'audio/mpeg');
		assert.strictEqual(audioTarget.folder, 'audio');
		assert.strictEqual(isSafeMultipartKey(audioTarget.key), true);

		assert.throws(
			() =>
				resolveMultipartTarget({
					type: 'audio',
					originalName: 'too-big.mp3',
					totalSize: 600 * 1024 * 1024,
					maxBytes: 500 * 1024 * 1024,
					headBytes: Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00\x00\x00')
				}),
			StorageValidationError
		);

		assert.throws(
			() =>
				resolveMultipartTarget({
					type: 'audio',
					originalName: 'fake.mp3',
					totalSize: 20 * 1024 * 1024,
					maxBytes: 500 * 1024 * 1024,
					headBytes: Buffer.from('<html>not audio</html>')
				}),
			StorageValidationError
		);

		assert.throws(
			() =>
				resolveMultipartTarget({
					type: 'document',
					originalName: 'script.exe',
					totalSize: 1024,
					maxBytes: 25 * 1024 * 1024,
					headBytes: Buffer.from('MZ\x90\x00')
				}),
			StorageValidationError
		);
	});
});
