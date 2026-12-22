import { asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './db';
import {
	broadcastGifPacks,
	broadcastGifs,
	broadcastReactionEmojis,
	broadcastStickerPacks,
	broadcastStickers
} from './db/schema';
import {
	DEFAULT_REACTION_EMOJIS,
	type BroadcastChatAssets,
	type BroadcastChatGif,
	type BroadcastChatSticker,
	type BroadcastGifPack,
	type BroadcastStickerMediaType,
	type BroadcastStickerPack
} from '$lib/broadcasts/chat-assets';

export async function getBroadcastReactionEmojis(): Promise<string[]> {
	const rows = await db
		.select({ emoji: broadcastReactionEmojis.emoji })
		.from(broadcastReactionEmojis)
		.orderBy(asc(broadcastReactionEmojis.sortOrder), asc(broadcastReactionEmojis.createdAt))
		.limit(200);
	return rows.length > 0 ? rows.map((row) => row.emoji) : [...DEFAULT_REACTION_EMOJIS];
}

export function broadcastStickerMediaType(value: string): BroadcastStickerMediaType {
	return value === 'tgs' || value === 'webm' ? value : 'webp';
}

export async function loadBroadcastChatAssets(
	options: { includeInactive?: boolean } = {}
): Promise<BroadcastChatAssets> {
	const [reactionEmojis, packs, stickers, gifPackRows, gifRows] = await Promise.all([
		getBroadcastReactionEmojis(),
		db.select().from(broadcastStickerPacks).orderBy(asc(broadcastStickerPacks.sortOrder)),
		db.select().from(broadcastStickers).orderBy(asc(broadcastStickers.sortOrder)),
		db.select().from(broadcastGifPacks).orderBy(asc(broadcastGifPacks.sortOrder)),
		db.select().from(broadcastGifs).orderBy(asc(broadcastGifs.sortOrder))
	]);
	const includeInactive = Boolean(options.includeInactive);
	const stickerPacks: BroadcastStickerPack[] = packs
		.filter((pack) => includeInactive || pack.isActive)
		.map((pack) => ({
			id: pack.id,
			title: pack.title,
			isActive: pack.isActive,
			sortOrder: pack.sortOrder,
			stickers: stickers
				.filter((sticker) => sticker.packId === pack.id && (includeInactive || sticker.isActive))
				.map((sticker) => ({
					id: sticker.id,
					packId: sticker.packId,
					mediaUrl: sticker.mediaUrl,
					mediaType: broadcastStickerMediaType(sticker.mediaType),
					isActive: sticker.isActive,
					sortOrder: sticker.sortOrder
				}))
		}));
	const gifPacks: BroadcastGifPack[] = gifPackRows
		.filter((pack) => includeInactive || pack.isActive)
		.map((pack) => ({
			id: pack.id,
			title: pack.title,
			isActive: pack.isActive,
			sortOrder: pack.sortOrder,
			gifs: gifRows
				.filter((gif) => gif.packId === pack.id && (includeInactive || gif.isActive))
				.map((gif) => ({
					id: gif.id,
					packId: gif.packId,
					title: gif.title,
					mediaUrl: gif.mediaUrl,
					isActive: gif.isActive,
					sortOrder: gif.sortOrder
				}))
		}));
	return { reactionEmojis, stickerPacks, gifPacks };
}

export async function loadBroadcastStickerMap(
	ids: string[]
): Promise<Map<string, BroadcastChatSticker>> {
	const uniqueIds = [...new Set(ids.filter(Boolean))];
	if (uniqueIds.length === 0) return new Map();
	const rows = await db
		.select({
			id: broadcastStickers.id,
			mediaUrl: broadcastStickers.mediaUrl,
			mediaType: broadcastStickers.mediaType,
			packTitle: broadcastStickerPacks.title
		})
		.from(broadcastStickers)
		.leftJoin(broadcastStickerPacks, eq(broadcastStickerPacks.id, broadcastStickers.packId))
		.where(inArray(broadcastStickers.id, uniqueIds));
	return new Map(
		rows.map((row) => [
			row.id,
			{
				id: row.id,
				mediaUrl: row.mediaUrl,
				mediaType: broadcastStickerMediaType(row.mediaType),
				packTitle: row.packTitle ?? null
			}
		])
	);
}

export async function loadBroadcastGifMap(ids: string[]): Promise<Map<string, BroadcastChatGif>> {
	const uniqueIds = [...new Set(ids.filter(Boolean))];
	if (uniqueIds.length === 0) return new Map();
	const rows = await db
		.select({ id: broadcastGifs.id, title: broadcastGifs.title, mediaUrl: broadcastGifs.mediaUrl })
		.from(broadcastGifs)
		.where(inArray(broadcastGifs.id, uniqueIds));
	return new Map(rows.map((row) => [row.id, { ...row }]));
}

export async function addBroadcastReactionEmoji(emoji: string): Promise<void> {
	const [row] = await db
		.select({ max: sql<number>`coalesce(max(${broadcastReactionEmojis.sortOrder}), -1)` })
		.from(broadcastReactionEmojis);
	await db
		.insert(broadcastReactionEmojis)
		.values({ emoji, sortOrder: Number(row?.max ?? -1) + 1 })
		.onConflictDoNothing();
}

export async function removeBroadcastReactionEmoji(emoji: string): Promise<void> {
	await db.delete(broadcastReactionEmojis).where(eq(broadcastReactionEmojis.emoji, emoji));
}

export async function createBroadcastStickerPack(title: string): Promise<string> {
	const [row] = await db
		.select({ max: sql<number>`coalesce(max(${broadcastStickerPacks.sortOrder}), -1)` })
		.from(broadcastStickerPacks);
	const [created] = await db
		.insert(broadcastStickerPacks)
		.values({ title, sortOrder: Number(row?.max ?? -1) + 1 })
		.returning({ id: broadcastStickerPacks.id });
	return created.id;
}

export async function setBroadcastStickerPackActive(
	id: string,
	isActive: boolean
): Promise<boolean> {
	const updated = await db
		.update(broadcastStickerPacks)
		.set({ isActive })
		.where(eq(broadcastStickerPacks.id, id))
		.returning({ id: broadcastStickerPacks.id });
	return updated.length > 0;
}

export async function addBroadcastSticker(
	packId: string,
	mediaUrl: string,
	mediaType: BroadcastStickerMediaType
): Promise<boolean> {
	const [pack] = await db
		.select({ id: broadcastStickerPacks.id })
		.from(broadcastStickerPacks)
		.where(eq(broadcastStickerPacks.id, packId))
		.limit(1);
	if (!pack) return false;
	const [row] = await db
		.select({ max: sql<number>`coalesce(max(${broadcastStickers.sortOrder}), -1)` })
		.from(broadcastStickers)
		.where(eq(broadcastStickers.packId, packId));
	await db.insert(broadcastStickers).values({
		packId,
		mediaUrl,
		mediaType,
		sortOrder: Number(row?.max ?? -1) + 1
	});
	return true;
}

export async function createBroadcastGif(
	packId: string,
	title: string,
	mediaUrl: string
): Promise<string> {
	const [row] = await db
		.select({ max: sql<number>`coalesce(max(${broadcastGifs.sortOrder}), -1)` })
		.from(broadcastGifs)
		.where(eq(broadcastGifs.packId, packId));
	const [created] = await db
		.insert(broadcastGifs)
		.values({ packId, title, mediaUrl, sortOrder: Number(row?.max ?? -1) + 1 })
		.returning({ id: broadcastGifs.id });
	return created.id;
}

export async function setBroadcastGifActive(id: string, isActive: boolean): Promise<boolean> {
	const updated = await db
		.update(broadcastGifs)
		.set({ isActive })
		.where(eq(broadcastGifs.id, id))
		.returning({ id: broadcastGifs.id });
	return updated.length > 0;
}

export async function setBroadcastStickerActive(id: string, isActive: boolean): Promise<boolean> {
	const updated = await db
		.update(broadcastStickers)
		.set({ isActive })
		.where(eq(broadcastStickers.id, id))
		.returning({ id: broadcastStickers.id });
	return updated.length > 0;
}

export async function createBroadcastGifPack(title: string): Promise<string> {
	const [row] = await db
		.select({ max: sql<number>`coalesce(max(${broadcastGifPacks.sortOrder}), -1)` })
		.from(broadcastGifPacks);
	const [created] = await db
		.insert(broadcastGifPacks)
		.values({ title, sortOrder: Number(row?.max ?? -1) + 1 })
		.returning({ id: broadcastGifPacks.id });
	return created.id;
}

export async function setBroadcastGifPackActive(id: string, isActive: boolean): Promise<boolean> {
	const updated = await db
		.update(broadcastGifPacks)
		.set({ isActive })
		.where(eq(broadcastGifPacks.id, id))
		.returning({ id: broadcastGifPacks.id });
	return updated.length > 0;
}
