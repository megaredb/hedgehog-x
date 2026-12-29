import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	BroadcastGif,
	BroadcastGifPack,
	BroadcastSticker,
	BroadcastStickerPack
} from '$lib/entities/broadcast';
import {
	ASSET_DELETE_ACTIONS,
	assetTabs,
	canDeleteStickerPack,
	canToggleStickerPack,
	deleteConfirmDescription,
	gifPackRows,
	gifPackSummary,
	hasImportingStickerPack,
	stickerImportPercent,
	stickerIsVisible,
	stickerPackRows,
	stickerPackSummary,
	stickerSourceNote,
	telegramPackUrl
} from './asset-models';

function sticker(id: string, overrides: Partial<BroadcastSticker> = {}): BroadcastSticker {
	return {
		id,
		packId: 'pack-1',
		mediaUrl: `/media/${id}.webp`,
		mediaType: 'webp',
		emoji: null,
		isActive: true,
		sortOrder: 0,
		sourceRemovedAt: null,
		...overrides
	};
}

function stickerPack(overrides: Partial<BroadcastStickerPack> = {}): BroadcastStickerPack {
	return {
		id: 'pack-1',
		title: 'Кошки',
		coverStickerId: null,
		isActive: true,
		sortOrder: 0,
		source: 'manual',
		telegramSetName: null,
		telegramStickerType: null,
		importState: 'ready',
		importTotal: 0,
		importDone: 0,
		importError: null,
		lastSyncedAt: null,
		stickers: [],
		...overrides
	};
}

function gif(id: string, overrides: Partial<BroadcastGif> = {}): BroadcastGif {
	return {
		id,
		packId: 'gif-pack-1',
		title: id,
		mediaUrl: `/media/${id}.webm`,
		isActive: true,
		sortOrder: 0,
		...overrides
	};
}

function gifPack(overrides: Partial<BroadcastGifPack> = {}): BroadcastGifPack {
	return {
		id: 'gif-pack-1',
		title: 'GIF-набор',
		coverGifId: null,
		isActive: true,
		sortOrder: 0,
		gifs: [],
		...overrides
	};
}

describe('admin broadcast asset tabs', () => {
	it('labels tabs with the asset counts', () => {
		const tabs = assetTabs({
			reactionEmojis: ['🔥', '👌', '👍'],
			stickerPacks: [stickerPack(), stickerPack({ id: 'pack-2' })],
			gifPacks: [gifPack()]
		});
		assert.deepEqual(tabs, [
			{ id: 'reactions', label: 'Реакции · 3' },
			{ id: 'stickers', label: 'Стикеры · 2 наборов' },
			{ id: 'gifs', label: 'GIF · 1 наборов' }
		]);
	});
});

describe('admin broadcast asset delete confirmation', () => {
	it('maps each delete kind to its form action', () => {
		assert.equal(ASSET_DELETE_ACTIONS.stickerPack, 'deleteStickerPack');
		assert.equal(ASSET_DELETE_ACTIONS.sticker, 'deleteSticker');
		assert.equal(ASSET_DELETE_ACTIONS.gifPack, 'deleteGifPack');
		assert.equal(ASSET_DELETE_ACTIONS.gif, 'deleteGif');
	});

	it('describes pack deletion and single item deletion', () => {
		assert.equal(deleteConfirmDescription(null), '');
		assert.equal(
			deleteConfirmDescription({ kind: 'stickerPack', id: '1', title: 'Кошки' }),
			'Набор «Кошки» и все его стикеры будут удалены.'
		);
		assert.equal(
			deleteConfirmDescription({ kind: 'gifPack', id: '1', title: 'Кошки' }),
			'Набор «Кошки» и все его GIF будут удалены.'
		);
		assert.equal(
			deleteConfirmDescription({ kind: 'sticker', id: '1', title: 'Кошки' }),
			'Будет удалён элемент «Кошки».'
		);
		assert.equal(
			deleteConfirmDescription({ kind: 'gif', id: '1', title: 'Кошки' }),
			'Будет удалён элемент «Кошки».'
		);
	});
});

describe('admin broadcast asset sidebar rows', () => {
	it('builds sticker rows with cover fallback, status and Telegram note', () => {
		const packs = [
			stickerPack({
				stickers: [sticker('a'), sticker('b'), sticker('c', { isActive: false })],
				coverStickerId: 'b'
			}),
			stickerPack({
				id: 'pack-2',
				isActive: false,
				source: 'telegram',
				telegramSetName: 'hedgehog_demo',
				importState: 'importing',
				importDone: 3,
				importTotal: 10,
				stickers: [sticker('d')]
			}),
			stickerPack({
				id: 'pack-3',
				source: 'telegram',
				importState: 'failed',
				stickers: []
			})
		];
		const rows = stickerPackRows(packs);
		assert.equal(rows.length, 3);
		assert.deepEqual(rows[0], {
			id: 'pack-1',
			title: 'Кошки',
			subtitle: '3 шт. · доступен',
			note: null,
			cover: { url: '/media/b.webp', mediaType: 'webp' }
		});
		assert.equal(rows[1].subtitle, '1 шт. · скрыт');
		assert.equal(rows[1].note, 'Telegram · 3/10');
		assert.equal(rows[1].cover?.url, '/media/d.webp');
		assert.equal(rows[2].note, 'Telegram · ошибка');
		assert.equal(rows[2].cover, null);
	});

	it('builds GIF rows from the GIF pack cover and count', () => {
		const rows = gifPackRows([
			gifPack({
				gifs: [gif('one'), gif('two', { isActive: false })],
				coverGifId: 'two'
			}),
			gifPack({ id: 'gif-pack-2', isActive: false })
		]);
		assert.deepEqual(rows[0], {
			id: 'gif-pack-1',
			title: 'GIF-набор',
			subtitle: '2 шт. · доступен',
			note: null,
			cover: { url: '/media/two.webm' }
		});
		assert.equal(rows[1].subtitle, '0 шт. · скрыт');
		assert.equal(rows[1].cover, null);
	});

	it('describes Telegram sources per import state', () => {
		const base = {
			source: 'telegram' as const,
			importState: 'ready' as const,
			importDone: 0,
			importTotal: 0
		};
		assert.equal(stickerSourceNote({ ...base, source: 'manual' }), null);
		assert.equal(stickerSourceNote(base), 'Telegram');
		assert.equal(
			stickerSourceNote({ ...base, importState: 'importing', importDone: 4, importTotal: 9 }),
			'Telegram · 4/9'
		);
		assert.equal(stickerSourceNote({ ...base, importState: 'failed' }), 'Telegram · ошибка');
	});

	it('describes the active pack summary in the header', () => {
		const pack = stickerPack({ stickers: [sticker('a'), sticker('b')] });
		assert.equal(stickerPackSummary(pack), '2 стикеров · доступен пользователям');
		assert.equal(
			stickerPackSummary(stickerPack({ ...pack, isActive: false })),
			'2 стикеров · скрыт'
		);
		const gifs = gifPack({ gifs: [gif('one')] });
		assert.equal(gifPackSummary(gifs), '1 GIF · доступен пользователям');
		assert.equal(gifPackSummary(gifPack({ ...gifs, isActive: false })), '1 GIF · скрыт');
	});
});

describe('admin broadcast sticker import state', () => {
	it('clamps import progress to 0..100', () => {
		assert.equal(stickerImportPercent(0, 0), 0);
		assert.equal(stickerImportPercent(1, 3), 33);
		assert.equal(stickerImportPercent(2, 3), 67);
		assert.equal(stickerImportPercent(5, 4), 100);
		assert.equal(stickerImportPercent(10, 10), 100);
	});

	it('builds a Telegram pack URL only when the set name exists', () => {
		assert.equal(telegramPackUrl({ telegramSetName: null }), '');
		assert.equal(
			telegramPackUrl({ telegramSetName: 'hedgehog_demo' }),
			'https://t.me/addstickers/hedgehog_demo'
		);
	});

	it('detects packs that still need polling', () => {
		assert.equal(hasImportingStickerPack([packWithState('ready')]), false);
		assert.equal(
			hasImportingStickerPack([packWithState('ready'), packWithState('importing')]),
			true
		);
	});

	it('disables toggles for importing and never-ready packs', () => {
		assert.equal(canToggleStickerPack({ isActive: true, importState: 'ready' }), true);
		assert.equal(canToggleStickerPack({ isActive: false, importState: 'ready' }), true);
		assert.equal(canToggleStickerPack({ isActive: true, importState: 'failed' }), true);
		assert.equal(canToggleStickerPack({ isActive: false, importState: 'failed' }), false);
		assert.equal(canToggleStickerPack({ isActive: true, importState: 'importing' }), false);
	});

	it('disables only in-flight pack deletion', () => {
		assert.equal(canDeleteStickerPack({ importState: 'ready' }), true);
		assert.equal(canDeleteStickerPack({ importState: 'failed' }), true);
		assert.equal(canDeleteStickerPack({ importState: 'importing' }), false);
	});

	it('dims inactive and source-removed stickers', () => {
		assert.equal(stickerIsVisible({ isActive: true, sourceRemovedAt: null }), true);
		assert.equal(stickerIsVisible({ isActive: false, sourceRemovedAt: null }), false);
		assert.equal(
			stickerIsVisible({ isActive: true, sourceRemovedAt: '2026-12-20T10:00:00Z' }),
			false
		);
	});
});

function packWithState(importState: BroadcastStickerPack['importState']): BroadcastStickerPack {
	return stickerPack({ importState });
}
