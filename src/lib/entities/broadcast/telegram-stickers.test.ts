import test from 'node:test';
import assert from 'node:assert/strict';
import {
	TELEGRAM_STICKER_MAX_BYTES,
	parseTelegramStickerLink,
	planTelegramStickerSync,
	telegramStickerFormat,
	validateTelegramStickerFile,
	validateTelegramStickerSet,
	type TelegramStickerMeta,
	type TelegramStickerSetMeta
} from '$lib/entities/broadcast/telegram-stickers';
import { isBroadcastStickerVisibleInChat } from '$lib/entities/broadcast/chat-assets';

function makeSticker(overrides: Partial<TelegramStickerMeta> = {}): TelegramStickerMeta {
	return {
		file_id: 'file-1',
		file_unique_id: 'unique-1',
		type: 'regular',
		width: 512,
		height: 512,
		is_animated: false,
		is_video: false,
		emoji: '😀',
		file_size: 100,
		...overrides
	};
}

function makeSet(
	stickers: TelegramStickerMeta[] = [makeSticker()],
	overrides: Partial<TelegramStickerSetMeta> = {}
): TelegramStickerSetMeta {
	return { name: 'Test_Set', title: 'Test Set', sticker_type: 'regular', stickers, ...overrides };
}

test('parseTelegramStickerLink accepts public addstickers links and a bare name', () => {
	for (const [input, name] of [
		['https://t.me/addstickers/UtyaDuck', 'UtyaDuck'],
		['t.me/addstickers/My_Set/', 'My_Set'],
		['  https://telegram.me/addstickers/MySet?start=1  ', 'MySet'],
		['MySet', 'MySet']
	]) {
		assert.deepEqual(parseTelegramStickerLink(input), { ok: true, name });
	}
});

test('parseTelegramStickerLink rejects non-sticker links, masks and bad names', () => {
	for (const input of [
		'',
		'https://t.me/addemoji/MyEmoji',
		'https://example.com/addstickers/MySet',
		'https://t.me/addstickers/MySet/extra',
		'https://t.me/addstickers/_bad',
		'https://t.me/addstickers/a__b',
		'https://user:pass@t.me/addstickers/MySet'
	]) {
		assert.equal(parseTelegramStickerLink(input).ok, false, input);
	}
});

test('validateTelegramStickerSet accepts regular sets and counts all formats', () => {
	const result = validateTelegramStickerSet(
		makeSet([
			makeSticker({ file_unique_id: 'webp-1', file_size: 1000 }),
			makeSticker({ file_unique_id: 'tgs-1', is_animated: true, file_size: 500 }),
			makeSticker({ file_unique_id: 'webm-1', is_video: true, file_size: 2000 })
		])
	);
	assert.equal(result.ok, true);
	if (!result.ok) return;
	assert.equal(result.summary.count, 3);
	assert.deepEqual(result.summary.formats, { webp: 1, tgs: 1, webm: 1 });
	assert.equal(result.summary.approxBytes, 3500);
});

test('validateTelegramStickerSet rejects unsupported types, limits, sizes and duplicate ids', () => {
	assert.equal(validateTelegramStickerSet(makeSet([], { sticker_type: 'mask' })).ok, false);
	assert.equal(validateTelegramStickerSet(makeSet([], { sticker_type: 'custom_emoji' })).ok, false);
	assert.equal(validateTelegramStickerSet(makeSet([])).ok, false);
	assert.equal(
		validateTelegramStickerSet(
			makeSet(Array.from({ length: 121 }, (_, i) => makeSticker({ file_unique_id: `u-${i}` })))
		).ok,
		false
	);
	assert.equal(validateTelegramStickerSet(makeSet([makeSticker({ width: 513 })])).ok, false);
	assert.equal(
		validateTelegramStickerSet(
			makeSet([makeSticker({ file_size: TELEGRAM_STICKER_MAX_BYTES.tgs + 1, is_animated: true })])
		).ok,
		false
	);
	assert.equal(
		validateTelegramStickerSet(
			makeSet([
				makeSticker({ file_unique_id: 'same' }),
				makeSticker({ file_unique_id: 'same', file_id: 'file-2' })
			])
		).ok,
		false
	);
	assert.equal(telegramStickerFormat({ is_animated: true, is_video: true }), null);
});

test('validateTelegramStickerFile checks size and magic for every supported format', () => {
	const webp = Buffer.from('RIFF0000WEBP', 'ascii');
	const tgs = Buffer.from([0x1f, 0x8b, 0x08, 0x00]);
	const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
	assert.equal(validateTelegramStickerFile('webp', webp).ok, true);
	assert.equal(validateTelegramStickerFile('tgs', tgs).ok, true);
	assert.equal(validateTelegramStickerFile('webm', webm).ok, true);
	assert.equal(validateTelegramStickerFile('webp', tgs).ok, false);
	assert.equal(validateTelegramStickerFile('tgs', new Uint8Array(0)).ok, false);
	assert.equal(
		validateTelegramStickerFile(
			'tgs',
			new Uint8Array(TELEGRAM_STICKER_MAX_BYTES.tgs + 1).fill(0, 0, 2)
		).ok,
		false
	);
});

test('planTelegramStickerSync classifies new, present, restored and missing Telegram stickers', () => {
	const rows = [
		{ id: 'a', fileUniqueId: 'u-1', removed: false },
		{ id: 'b', fileUniqueId: 'u-2', removed: true },
		{ id: 'manual', fileUniqueId: null, removed: false },
		{ id: 'd', fileUniqueId: 'u-3', removed: false }
	];
	const plan = planTelegramStickerSync(rows, ['u-1', 'u-1', 'u-2', 'u-4']);
	assert.deepEqual(plan.incomingUniqueIds, ['u-1', 'u-2', 'u-4']);
	assert.deepEqual(plan.newUniqueIds, ['u-4']);
	assert.deepEqual(plan.presentIds, ['a', 'b']);
	assert.deepEqual(plan.restoredIds, ['b']);
	assert.deepEqual(plan.unchangedIds, ['a']);
	assert.deepEqual(plan.missingIds, ['d']);
});

test('isBroadcastStickerVisibleInChat hides removed Telegram stickers even if still marked active', () => {
	assert.equal(isBroadcastStickerVisibleInChat({ isActive: true, sourceRemovedAt: null }), true);
	assert.equal(isBroadcastStickerVisibleInChat({ isActive: false, sourceRemovedAt: null }), false);
	assert.equal(
		isBroadcastStickerVisibleInChat({
			isActive: true,
			sourceRemovedAt: '2026-12-23T10:00:00.000Z'
		}),
		false
	);
	assert.equal(
		isBroadcastStickerVisibleInChat(
			{ isActive: false, sourceRemovedAt: '2026-12-23T10:00:00.000Z' },
			true
		),
		true
	);
});
