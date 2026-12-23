import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import {
	MAX_TGS_DECOMPRESSED_BYTES,
	validateTelegramStickerPayload
} from '$lib/server/telegram/sticker-files';

test('validateTelegramStickerPayload accepts gzipped Lottie JSON for TGS', () => {
	const payload = gzipSync(Buffer.from(JSON.stringify({ v: '5.5.0', layers: [] })));
	assert.equal(validateTelegramStickerPayload('tgs', payload).ok, true);
});

test('validateTelegramStickerPayload rejects invalid or oversized TGS data', () => {
	const broken = Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0x00]);
	assert.equal(validateTelegramStickerPayload('tgs', broken).ok, false);
	const badJson = gzipSync(Buffer.from('not json'));
	assert.equal(validateTelegramStickerPayload('tgs', badJson).ok, false);
	const arrayJson = gzipSync(Buffer.from('[]'));
	assert.equal(validateTelegramStickerPayload('tgs', arrayJson).ok, false);
	assert.ok(MAX_TGS_DECOMPRESSED_BYTES >= 1024 * 1024);
});

test('validateTelegramStickerPayload delegates WebP and WebM checks to magic validation', () => {
	assert.equal(
		validateTelegramStickerPayload('webp', Buffer.from('RIFF0000WEBP', 'ascii')).ok,
		true
	);
	assert.equal(
		validateTelegramStickerPayload('webm', Buffer.from([0x1a, 0x45, 0xdf, 0xa3])).ok,
		true
	);
	assert.equal(
		validateTelegramStickerPayload('webm', Buffer.from('RIFF0000WEBP', 'ascii')).ok,
		false
	);
});
