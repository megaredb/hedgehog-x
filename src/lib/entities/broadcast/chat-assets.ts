export type BroadcastStickerMediaType = 'webp' | 'tgs' | 'webm';
export type BroadcastStickerSource = 'manual' | 'telegram';
export type BroadcastStickerImportState = 'ready' | 'importing' | 'failed';

export interface BroadcastSticker {
	id: string;
	packId: string;
	mediaUrl: string;
	mediaType: BroadcastStickerMediaType;
	emoji: string | null;
	isActive: boolean;
	sortOrder: number;
	/** Sticker disappeared from its Telegram source during the last sync. */
	sourceRemovedAt: string | null;
}

export interface BroadcastStickerPack {
	id: string;
	title: string;
	coverStickerId: string | null;
	isActive: boolean;
	sortOrder: number;
	source: BroadcastStickerSource;
	telegramSetName: string | null;
	telegramStickerType: string | null;
	importState: BroadcastStickerImportState;
	importTotal: number;
	importDone: number;
	importError: string | null;
	lastSyncedAt: string | null;
	stickers: BroadcastSticker[];
}

export interface BroadcastGif {
	id: string;
	packId: string | null;
	title: string;
	mediaUrl: string;
	isActive: boolean;
	sortOrder: number;
}

export interface BroadcastGifPack {
	id: string;
	title: string;
	coverGifId: string | null;
	isActive: boolean;
	sortOrder: number;
	gifs: BroadcastGif[];
}

export interface BroadcastChatAssets {
	reactionEmojis: string[];
	stickerPacks: BroadcastStickerPack[];
	gifPacks: BroadcastGifPack[];
}

export interface BroadcastChatSticker {
	id: string;
	mediaUrl: string;
	mediaType: BroadcastStickerMediaType;
	packTitle: string | null;
}

export interface BroadcastChatGif {
	id: string;
	title: string;
	mediaUrl: string;
}

export const DEFAULT_REACTION_EMOJIS: string[] = [
	'🔥',
	'👌',
	'🤣',
	'🤯',
	'🤝',
	'❤️',
	'👍',
	'😁',
	'😂',
	'😍',
	'🥰',
	'😎',
	'🤔',
	'😢',
	'😡',
	'🥳',
	'👏',
	'🙏',
	'💯',
	'🎉'
];

/** Selected reaction goes first; the rest keep their admin order. */
export function reactionEmojisSelectedFirst(
	emojis: readonly string[],
	selected: string | null | undefined
): string[] {
	if (!selected || !emojis.includes(selected)) return [...emojis];
	return [selected, ...emojis.filter((emoji) => emoji !== selected)];
}

/** Reaction chips: the user's selected reaction first, remaining by count. */
export function activeReactionsSelectedFirst(
	reactions: Record<string, number> | null | undefined,
	selected: string | null | undefined
): Array<[string, number]> {
	return Object.entries(reactions ?? {})
		.filter(([, count]) => count > 0)
		.sort((a, b) => Number(b[0] === selected) - Number(a[0] === selected) || b[1] - a[1]);
}

export function isBroadcastStickerVisibleInChat(
	sticker: { isActive: boolean; sourceRemovedAt: string | Date | null },
	includeInactive = false
): boolean {
	return includeInactive || (sticker.isActive && !sticker.sourceRemovedAt);
}

/** Pack cover: explicit cover id, then the first active item, then the first item. */
export function stickerPackCover(pack: BroadcastStickerPack): BroadcastSticker | null {
	return (
		pack.stickers.find((sticker) => sticker.id === pack.coverStickerId) ??
		pack.stickers.find((sticker) => sticker.isActive) ??
		pack.stickers[0] ??
		null
	);
}

/** Pack cover: explicit cover id, then the first active item, then the first item. */
export function gifPackCover(pack: BroadcastGifPack): BroadcastGif | null {
	return (
		pack.gifs.find((gif) => gif.id === pack.coverGifId) ??
		pack.gifs.find((gif) => gif.isActive) ??
		pack.gifs[0] ??
		null
	);
}

/** Extract grapheme-level emoji sequences from a sent message body. */
export function extractEmojisFromText(text: string): string[] {
	const segmenter = new Intl.Segmenter('ru', { granularity: 'grapheme' });
	const result: string[] = [];
	for (const { segment } of segmenter.segment(text)) {
		if (/\p{Extended_Pictographic}/u.test(segment)) result.push(segment);
	}
	return result;
}

/** Grapheme-level emoji parts when the whole message is emoji only. */
export function emojiOnlyGraphemes(text: string): string[] | null {
	const trimmed = text.trim();
	if (!trimmed) return null;
	const segmenter = new Intl.Segmenter('ru', { granularity: 'grapheme' });
	const parts = [...segmenter.segment(trimmed)]
		.map((part) => part.segment)
		.filter((part) => part.trim().length > 0);
	if (parts.length === 0) return null;
	const only = parts.every(
		(part) => /\p{Extended_Pictographic}/u.test(part) || /\p{Emoji_Presentation}/u.test(part)
	);
	return only ? parts : null;
}

/** Most recently used emojis from the viewer's own sent chat messages. */
export function recentEmojisFromSentBodies(bodies: string[], limit = 24): string[] {
	const result: string[] = [];
	for (const body of [...bodies].reverse()) {
		for (const emoji of extractEmojisFromText(body)) {
			if (result.includes(emoji)) continue;
			result.push(emoji);
			if (result.length >= limit) return result;
		}
	}
	return result;
}
