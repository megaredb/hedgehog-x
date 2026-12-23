export type BroadcastStickerMediaType = 'webp' | 'tgs' | 'webm';

export interface BroadcastSticker {
	id: string;
	packId: string;
	mediaUrl: string;
	mediaType: BroadcastStickerMediaType;
	emoji: string | null;
	isActive: boolean;
	sortOrder: number;
}

export interface BroadcastStickerPack {
	id: string;
	title: string;
	coverStickerId: string | null;
	isActive: boolean;
	sortOrder: number;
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
