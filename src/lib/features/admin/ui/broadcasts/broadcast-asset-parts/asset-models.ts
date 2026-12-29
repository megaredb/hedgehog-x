import {
	gifPackCover,
	stickerPackCover,
	type BroadcastChatAssets,
	type BroadcastGifPack,
	type BroadcastStickerMediaType,
	type BroadcastStickerPack
} from '$lib/entities/broadcast';

export type AssetSection = 'reactions' | 'stickers' | 'gifs';
export type AssetDeleteKind = 'stickerPack' | 'sticker' | 'gifPack' | 'gif';

export interface AssetDeleteTarget {
	kind: AssetDeleteKind;
	id: string;
	title: string;
}

export const ASSET_DELETE_ACTIONS: Record<AssetDeleteKind, string> = {
	stickerPack: 'deleteStickerPack',
	sticker: 'deleteSticker',
	gifPack: 'deleteGifPack',
	gif: 'deleteGif'
};

export interface AssetTab {
	id: AssetSection;
	label: string;
}

export function assetTabs(
	assets: Pick<BroadcastChatAssets, 'reactionEmojis' | 'stickerPacks' | 'gifPacks'>
): AssetTab[] {
	return [
		{ id: 'reactions', label: `Реакции · ${assets.reactionEmojis.length}` },
		{ id: 'stickers', label: `Стикеры · ${assets.stickerPacks.length} наборов` },
		{ id: 'gifs', label: `GIF · ${assets.gifPacks.length} наборов` }
	];
}

export function deleteConfirmDescription(target: AssetDeleteTarget | null): string {
	if (!target) return '';
	if (target.kind === 'stickerPack') {
		return `Набор «${target.title}» и все его стикеры будут удалены.`;
	}
	if (target.kind === 'gifPack') {
		return `Набор «${target.title}» и все его GIF будут удалены.`;
	}
	return `Будет удалён элемент «${target.title}».`;
}

export interface AssetPackCoverData {
	url: string;
	mediaType?: BroadcastStickerMediaType;
}

export interface AssetPackRow {
	id: string;
	title: string;
	subtitle: string;
	note: string | null;
	cover: AssetPackCoverData | null;
}

function packSubtitle(count: number, isActive: boolean): string {
	return `${count} шт. · ${isActive ? 'доступен' : 'скрыт'}`;
}

/** Small sidebar line for a Telegram-sourced sticker pack. */
export function stickerSourceNote(
	pack: Pick<BroadcastStickerPack, 'source' | 'importState' | 'importDone' | 'importTotal'>
): string | null {
	if (pack.source !== 'telegram') return null;
	if (pack.importState === 'importing') return `Telegram · ${pack.importDone}/${pack.importTotal}`;
	if (pack.importState === 'failed') return 'Telegram · ошибка';
	return 'Telegram';
}

export function stickerPackRows(packs: readonly BroadcastStickerPack[]): AssetPackRow[] {
	return packs.map((pack) => {
		const cover = stickerPackCover(pack);
		return {
			id: pack.id,
			title: pack.title,
			subtitle: packSubtitle(pack.stickers.length, pack.isActive),
			note: stickerSourceNote(pack),
			cover: cover ? { url: cover.mediaUrl, mediaType: cover.mediaType } : null
		};
	});
}

export function gifPackRows(packs: readonly BroadcastGifPack[]): AssetPackRow[] {
	return packs.map((pack) => {
		const cover = gifPackCover(pack);
		return {
			id: pack.id,
			title: pack.title,
			subtitle: packSubtitle(pack.gifs.length, pack.isActive),
			note: null,
			cover: cover ? { url: cover.mediaUrl } : null
		};
	});
}

export function stickerPackSummary(
	pack: Pick<BroadcastStickerPack, 'stickers' | 'isActive'>
): string {
	return `${pack.stickers.length} стикеров · ${pack.isActive ? 'доступен пользователям' : 'скрыт'}`;
}

export function gifPackSummary(pack: Pick<BroadcastGifPack, 'gifs' | 'isActive'>): string {
	return `${pack.gifs.length} GIF · ${pack.isActive ? 'доступен пользователям' : 'скрыт'}`;
}

export function stickerImportPercent(done: number, total: number): number {
	return Math.min(100, Math.round((done / Math.max(1, total)) * 100));
}

export function telegramPackUrl(pack: Pick<BroadcastStickerPack, 'telegramSetName'>): string {
	return pack.telegramSetName ? `https://t.me/addstickers/${pack.telegramSetName}` : '';
}

export function hasImportingStickerPack(
	packs: readonly Pick<BroadcastStickerPack, 'importState'>[]
): boolean {
	return packs.some((pack) => pack.importState === 'importing');
}

export function canToggleStickerPack(
	pack: Pick<BroadcastStickerPack, 'isActive' | 'importState'>
): boolean {
	if (pack.importState === 'importing') return false;
	return pack.isActive || pack.importState === 'ready';
}

export function canDeleteStickerPack(pack: Pick<BroadcastStickerPack, 'importState'>): boolean {
	return pack.importState !== 'importing';
}

export function stickerIsVisible(sticker: {
	isActive: boolean;
	sourceRemovedAt: string | null;
}): boolean {
	return sticker.isActive && !sticker.sourceRemovedAt;
}
