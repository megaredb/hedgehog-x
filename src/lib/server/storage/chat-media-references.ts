import { extractStorageKey } from '$lib/server/storage/r2';

export interface ChatMediaUsage {
	kind: string;
	id: string;
	label: string;
}

export interface ChatStickerMediaRow {
	id: string;
	mediaUrl: string;
	emoji?: string | null;
	packTitle?: string | null;
}

export interface ChatGifMediaRow {
	id: string;
	mediaUrl: string;
	title?: string | null;
}

/** Add sticker/GIF references to media-asset usage results. */
export function appendChatMediaAssetUsages(
	result: Map<string, ChatMediaUsage[]>,
	targetKeys: ReadonlySet<string>,
	allowedOrigins: ReadonlySet<string>,
	stickers: readonly ChatStickerMediaRow[],
	gifs: readonly ChatGifMediaRow[]
): void {
	for (const row of stickers) {
		const key = extractStorageKey(row.mediaUrl, allowedOrigins);
		if (!key || !targetKeys.has(key)) continue;
		const label = row.packTitle
			? `Стикер чата: ${row.packTitle}${row.emoji ? ` ${row.emoji}` : ''}`
			: 'Стикер чата';
		const usages = result.get(key) ?? [];
		usages.push({ kind: 'broadcast_sticker', id: row.id, label });
		result.set(key, usages);
	}
	for (const row of gifs) {
		const key = extractStorageKey(row.mediaUrl, allowedOrigins);
		if (!key || !targetKeys.has(key)) continue;
		const usages = result.get(key) ?? [];
		usages.push({
			kind: 'broadcast_gif',
			id: row.id,
			label: row.title ? `GIF чата: ${row.title}` : 'GIF чата'
		});
		result.set(key, usages);
	}
}

/** Add raw sticker/GIF media URLs to the R2 orphan reference set. */
export function appendChatMediaReferenceUrls(
	urls: Set<string>,
	stickers: readonly Pick<ChatStickerMediaRow, 'mediaUrl'>[],
	gifs: readonly Pick<ChatGifMediaRow, 'mediaUrl'>[]
): void {
	for (const row of [...stickers, ...gifs]) {
		const url = typeof row.mediaUrl === 'string' ? row.mediaUrl.trim() : '';
		if (url) urls.add(url);
	}
}
