import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	BroadcastGifPack,
	BroadcastSticker,
	BroadcastStickerPack
} from '$lib/entities/broadcast';
import {
	emojiPickerDialogLabel,
	emojiPickerListClass,
	emojiPickerSearchPlaceholder,
	gifPickerEntries,
	recentGifEntries,
	recentStickerEntries,
	searchEmojiEntries,
	searchGifEntries,
	searchStickerEntries,
	stickerPickerEntries
} from './emojiPickerData';

function sticker(
	id: string,
	packId: string,
	emoji: string | null,
	mediaType: BroadcastSticker['mediaType'] = 'webp'
): BroadcastSticker {
	return {
		id,
		packId,
		mediaUrl: `/stickers/${id}.${mediaType}`,
		mediaType,
		emoji,
		isActive: true,
		sortOrder: 0,
		sourceRemovedAt: null
	};
}

const STICKER_PACKS: BroadcastStickerPack[] = [
	{
		id: 'pack-1',
		title: 'Ёжики',
		coverStickerId: 'st-1',
		isActive: true,
		sortOrder: 0,
		source: 'manual',
		telegramSetName: null,
		telegramStickerType: null,
		importState: 'ready',
		importTotal: 2,
		importDone: 2,
		importError: null,
		lastSyncedAt: null,
		stickers: [sticker('st-1', 'pack-1', '🦔'), sticker('st-2', 'pack-1', null, 'tgs')]
	},
	{
		id: 'pack-2',
		title: 'Книги',
		coverStickerId: null,
		isActive: true,
		sortOrder: 1,
		source: 'telegram',
		telegramSetName: 'books',
		telegramStickerType: 'regular',
		importState: 'ready',
		importTotal: 1,
		importDone: 1,
		importError: null,
		lastSyncedAt: null,
		stickers: [sticker('st-3', 'pack-2', '📚')]
	}
];

const GIF_PACKS: BroadcastGifPack[] = [
	{
		id: 'gif-pack-1',
		title: 'Реакции',
		coverGifId: 'gif-1',
		isActive: true,
		sortOrder: 0,
		gifs: [
			{
				id: 'gif-1',
				packId: 'gif-pack-1',
				title: 'Ёжик в эфире',
				mediaUrl: '/gifs/gif-1.webm',
				isActive: true,
				sortOrder: 0
			},
			{
				id: 'gif-2',
				packId: 'gif-pack-1',
				title: 'Аплодисменты',
				mediaUrl: '/gifs/gif-2.webm',
				isActive: true,
				sortOrder: 1
			}
		]
	}
];

describe('searchEmojiEntries', () => {
	it('returns nothing for an empty query', () => {
		assert.deepEqual(searchEmojiEntries(''), []);
		assert.deepEqual(searchEmojiEntries('   '), []);
	});

	it('matches emoji and keywords case-insensitively', () => {
		assert.equal(searchEmojiEntries('🔥')[0]?.emoji, '🔥');
		const fire = searchEmojiEntries('FIRE');
		assert.ok(fire.some((entry) => entry.emoji === '🔥'));
		assert.ok(searchEmojiEntries('кофе').some((entry) => entry.emoji === '☕'));
	});

	it('returns a single entry per emoji', () => {
		const results = searchEmojiEntries('😀');
		assert.equal(results.length, 1);
		assert.equal(results[0].emoji, '😀');
	});
});

describe('sticker picker helpers', () => {
	it('flattens packs into (pack, sticker) entries in order', () => {
		const entries = stickerPickerEntries(STICKER_PACKS);
		assert.deepEqual(
			entries.map(({ sticker: item }) => item.id),
			['st-1', 'st-2', 'st-3']
		);
		assert.equal(entries[2].pack.title, 'Книги');
	});

	it('searches by pack title, sticker emoji and media type', () => {
		const entries = stickerPickerEntries(STICKER_PACKS);
		assert.deepEqual(
			searchStickerEntries(entries, 'ёж').map(({ sticker: item }) => item.id),
			['st-1', 'st-2']
		);
		assert.deepEqual(
			searchStickerEntries(entries, '📚').map(({ sticker: item }) => item.id),
			['st-3']
		);
		assert.deepEqual(
			searchStickerEntries(entries, 'TGS').map(({ sticker: item }) => item.id),
			['st-2']
		);
		assert.deepEqual(searchStickerEntries(entries, '  '), []);
	});

	it('keeps recent ids order and deduplicates', () => {
		const entries = stickerPickerEntries(STICKER_PACKS);
		assert.deepEqual(
			recentStickerEntries(entries, ['st-3', 'missing', 'st-3', 'st-1']).map(
				({ sticker: item }) => item.id
			),
			['st-3', 'st-1']
		);
		assert.deepEqual(recentStickerEntries(entries, []), []);
	});
});

describe('gif picker helpers', () => {
	it('flattens packs and searches title fields', () => {
		const entries = gifPickerEntries(GIF_PACKS);
		assert.deepEqual(
			entries.map(({ gif }) => gif.id),
			['gif-1', 'gif-2']
		);
		assert.deepEqual(
			searchGifEntries(entries, 'реакции').map(({ gif }) => gif.id),
			['gif-1', 'gif-2']
		);
		assert.deepEqual(
			searchGifEntries(entries, 'АПЛОД').map(({ gif }) => gif.id),
			['gif-2']
		);
		assert.deepEqual(searchGifEntries(entries, ''), []);
	});

	it('keeps recent ids order and ignores unknown ids', () => {
		const entries = gifPickerEntries(GIF_PACKS);
		assert.deepEqual(
			recentGifEntries(entries, ['gif-2', 'nope']).map(({ gif }) => gif.id),
			['gif-2']
		);
	});
});

describe('emoji picker tab text', () => {
	it('returns per-tab search and dialog labels', () => {
		assert.equal(emojiPickerSearchPlaceholder('emoji'), 'Поиск эмодзи');
		assert.equal(emojiPickerSearchPlaceholder('stickers'), 'Поиск стикеров');
		assert.equal(emojiPickerSearchPlaceholder('gifs'), 'Поиск GIF');
		assert.equal(emojiPickerDialogLabel('emoji'), 'Выбор эмодзи');
		assert.equal(emojiPickerDialogLabel('stickers'), 'Выбор стикера');
		assert.equal(emojiPickerDialogLabel('gifs'), 'Выбор GIF');
	});

	it('keeps the scrollable list contract for inline and popover modes', () => {
		assert.ok(emojiPickerListClass(true).includes('min-h-0 flex-1'));
		assert.ok(emojiPickerListClass(true).includes('overflow-y-auto'));
		assert.ok(emojiPickerListClass(false).includes('max-h-64'));
	});
});
