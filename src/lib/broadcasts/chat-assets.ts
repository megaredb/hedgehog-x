export type BroadcastStickerMediaType = 'webp' | 'tgs';

export interface BroadcastSticker {
	id: string;
	packId: string;
	mediaUrl: string;
	mediaType: BroadcastStickerMediaType;
	sortOrder: number;
}

export interface BroadcastStickerPack {
	id: string;
	title: string;
	isActive: boolean;
	sortOrder: number;
	stickers: BroadcastSticker[];
}

export interface BroadcastGif {
	id: string;
	title: string;
	mediaUrl: string;
	isActive: boolean;
	sortOrder: number;
}

export interface BroadcastChatAssets {
	reactionEmojis: string[];
	stickerPacks: BroadcastStickerPack[];
	gifs: BroadcastGif[];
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
