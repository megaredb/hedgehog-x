import { error, json } from '@sveltejs/kit';
import { formText as text } from '$lib/shared/lib/form';
import { requireAdmin } from '$lib/server/admin';
import { cacheHeaders } from '$lib/server/http-cache';
import {
	loadBroadcastChatAssets,
	addBroadcastReactionEmoji,
	removeBroadcastReactionEmoji,
	createBroadcastStickerPack,
	setBroadcastStickerPackActive,
	addBroadcastSticker,
	createBroadcastGif,
	setBroadcastGifActive,
	setBroadcastStickerActive,
	createBroadcastGifPack,
	setBroadcastGifPackActive,
	renameBroadcastStickerPack,
	setBroadcastStickerPackCover,
	deleteBroadcastStickerPack,
	deleteBroadcastSticker,
	setBroadcastStickerEmoji,
	renameBroadcastGifPack,
	setBroadcastGifPackCover,
	deleteBroadcastGifPack,
	deleteBroadcastGif,
	updateBroadcastGifTitle
} from '$lib/server/broadcast-chat-assets';
import {
	previewTelegramStickerPack,
	resumeTelegramStickerImport,
	startTelegramStickerImport
} from '$lib/server/broadcast-sticker-imports';
import {
	MAX_DOCUMENT_BYTES,
	MAX_IMAGE_BYTES,
	MAX_VIDEO_BYTES,
	StorageValidationError
} from '$lib/server/storage/r2';
import { uploadAndCatalogFile } from '$lib/server/storage/media-catalog';
import type { RequestHandler } from './$types';

function activeFlag(form: FormData): boolean | null {
	const value = text(form, 'active');
	if (value === 'true') return true;
	if (value === 'false') return false;
	return null;
}

export const GET: RequestHandler = async ({ locals }) => {
	requireAdmin(locals);
	return json(await loadBroadcastChatAssets({ includeInactive: true }), {
		headers: cacheHeaders('privateNoStore')
	});
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const admin = requireAdmin(locals);
	const form = await request.formData().catch(() => null);
	if (!form) throw error(400, 'Некорректная форма');
	const action = text(form, 'action');
	try {
		if (action === 'addEmoji') {
			const emoji = text(form, 'emoji');
			if (!emoji || [...emoji].length > 8 || !/\p{Extended_Pictographic}/u.test(emoji))
				throw error(400, 'Укажите один эмодзи');
			await addBroadcastReactionEmoji(emoji);
			return json({ ok: true });
		}
		if (action === 'removeEmoji') {
			const emoji = text(form, 'emoji');
			if (!emoji) throw error(400, 'Не указан эмодзи');
			await removeBroadcastReactionEmoji(emoji);
			return json({ ok: true });
		}
		if (action === 'previewTelegramStickerPack') {
			const result = await previewTelegramStickerPack(text(form, 'url'));
			if (!result.ok) throw error(400, result.error);
			return json({ ok: true, preview: result.preview });
		}
		if (action === 'importTelegramStickerPack') {
			const result = await startTelegramStickerImport({
				url: text(form, 'url'),
				title: text(form, 'title') || null,
				uploadedBy: admin.id
			});
			if (!result.ok) throw error(400, result.error);
			return json({
				ok: true,
				packId: result.packId,
				created: result.created,
				alreadyImporting: result.alreadyImporting
			});
		}
		if (action === 'resumeTelegramStickerPack') {
			const id = text(form, 'id');
			if (!id) throw error(400, 'Не указан набор');
			const result = await resumeTelegramStickerImport(id, admin.id);
			if (!result.ok) throw error(400, result.error);
			return json({ ok: true, packId: result.packId, queued: result.queued });
		}
		if (action === 'createPack') {
			const title = text(form, 'title');
			if (!title || title.length > 120) throw error(400, 'Укажите название набора');
			return json({ ok: true, id: await createBroadcastStickerPack(title) });
		}
		if (action === 'setPackActive') {
			const id = text(form, 'id');
			const active = activeFlag(form);
			if (!id || active === null) throw error(400, 'Некорректный набор');
			if (active) {
				const pack = (await loadBroadcastChatAssets({ includeInactive: true })).stickerPacks.find(
					(item) => item.id === id
				);
				if (!pack) throw error(404, 'Набор не найден');
				if (pack.importState !== 'ready') throw error(409, 'Импорт набора ещё не завершён');
			}
			if (!(await setBroadcastStickerPackActive(id, active))) throw error(404, 'Набор не найден');
			return json({ ok: true });
		}
		if (action === 'uploadSticker') {
			const packId = text(form, 'packId');
			const file = form.get('file');
			if (!packId || !(file instanceof File) || file.size === 0)
				throw error(400, 'Выберите набор и файл стикера');
			const assets = await loadBroadcastChatAssets({ includeInactive: true });
			if (!assets.stickerPacks.some((pack) => pack.id === packId))
				throw error(404, 'Набор не найден');
			const fileName = file.name.toLowerCase();
			const isTgs = fileName.endsWith('.tgs');
			const isWebm = fileName.endsWith('.webm');
			const isImage = /\.(webp|png|jpe?g|gif)$/i.test(fileName);
			if (!isTgs && !isWebm && !isImage)
				throw error(400, 'Стикер должен быть изображением (webp/png/jpg), .tgs или .webm');
			const maxBytes = isTgs ? MAX_DOCUMENT_BYTES : isWebm ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
			if (file.size > maxBytes) throw error(413, 'Файл стикера слишком большой');
			const uploaded = await uploadAndCatalogFile({
				buffer: Buffer.from(await file.arrayBuffer()),
				type: isTgs ? 'document' : isWebm ? 'video' : 'image',
				originalName: file.name,
				contentType: file.type,
				folder: 'broadcasts',
				maxBytes,
				uploadedBy: admin.id
			});
			await addBroadcastSticker(packId, uploaded.url, isTgs ? 'tgs' : isWebm ? 'webm' : 'webp');
			return json({ ok: true });
		}
		if (action === 'createGifPack') {
			const title = text(form, 'title');
			if (!title || title.length > 120) throw error(400, 'Укажите название набора GIF');
			return json({ ok: true, id: await createBroadcastGifPack(title) });
		}
		if (action === 'setGifPackActive') {
			const id = text(form, 'id');
			const active = activeFlag(form);
			if (!id || active === null) throw error(400, 'Некорректный набор GIF');
			if (!(await setBroadcastGifPackActive(id, active))) throw error(404, 'Набор GIF не найден');
			return json({ ok: true });
		}
		if (action === 'createGif') {
			const title = text(form, 'title') || 'GIF';
			const packId = text(form, 'packId');
			const file = form.get('file');
			if (!packId) throw error(400, 'Выберите набор GIF');
			const assets = await loadBroadcastChatAssets({ includeInactive: true });
			if (!assets.gifPacks.some((pack) => pack.id === packId))
				throw error(404, 'Набор GIF не найден');
			if (!(file instanceof File) || file.size === 0) throw error(400, 'Выберите GIF-файл');
			if (file.size > MAX_VIDEO_BYTES) throw error(413, 'GIF-файл слишком большой');
			if (!/\.(mp4|webm|mov|m4v)$/i.test(file.name))
				throw error(400, 'Поддерживаются видеофайлы mp4/webm');
			const uploaded = await uploadAndCatalogFile({
				buffer: Buffer.from(await file.arrayBuffer()),
				type: 'video',
				originalName: file.name,
				contentType: file.type,
				folder: 'broadcasts',
				maxBytes: MAX_VIDEO_BYTES,
				uploadedBy: admin.id
			});
			return json({ ok: true, id: await createBroadcastGif(packId, title, uploaded.url) });
		}
		if (action === 'setGifActive') {
			const id = text(form, 'id');
			const active = activeFlag(form);
			if (!id || active === null) throw error(400, 'Некорректный GIF');
			if (!(await setBroadcastGifActive(id, active))) throw error(404, 'GIF не найден');
			return json({ ok: true });
		}
		if (action === 'setStickerActive') {
			const id = text(form, 'id');
			const active = activeFlag(form);
			if (!id || active === null) throw error(400, 'Некорректный стикер');
			if (!(await setBroadcastStickerActive(id, active))) throw error(404, 'Стикер не найден');
			return json({ ok: true });
		}
		if (action === 'renameStickerPack' || action === 'renameGifPack') {
			const id = text(form, 'id');
			const title = text(form, 'title');
			if (!id || !title || title.length > 120) throw error(400, 'Укажите название набора');
			const ok =
				action === 'renameStickerPack'
					? await renameBroadcastStickerPack(id, title)
					: await renameBroadcastGifPack(id, title);
			if (!ok) throw error(404, 'Набор не найден');
			return json({ ok: true });
		}
		if (action === 'setStickerPackCover' || action === 'setGifPackCover') {
			const id = text(form, 'id');
			const coverId = text(form, action === 'setStickerPackCover' ? 'stickerId' : 'gifId') || null;
			if (!id) throw error(400, 'Не указан набор');
			const ok =
				action === 'setStickerPackCover'
					? await setBroadcastStickerPackCover(id, coverId)
					: await setBroadcastGifPackCover(id, coverId);
			if (!ok) throw error(404, 'Набор или иконка не найдены');
			return json({ ok: true });
		}
		if (action === 'deleteStickerPack' || action === 'deleteGifPack') {
			const id = text(form, 'id');
			if (!id) throw error(400, 'Не указан набор');
			const ok =
				action === 'deleteStickerPack'
					? await deleteBroadcastStickerPack(id)
					: await deleteBroadcastGifPack(id);
			if (!ok) throw error(404, 'Набор не найден');
			return json({ ok: true });
		}
		if (action === 'deleteSticker') {
			const id = text(form, 'id');
			if (!id) throw error(400, 'Не указан стикер');
			if (!(await deleteBroadcastSticker(id))) throw error(404, 'Стикер не найден');
			return json({ ok: true });
		}
		if (action === 'deleteGif') {
			const id = text(form, 'id');
			if (!id) throw error(400, 'Не указан GIF');
			if (!(await deleteBroadcastGif(id))) throw error(404, 'GIF не найден');
			return json({ ok: true });
		}
		if (action === 'setStickerEmoji') {
			const id = text(form, 'id');
			const emoji = text(form, 'emoji');
			if (!id) throw error(400, 'Не указан стикер');
			if (emoji && ([...emoji].length > 8 || !/\p{Extended_Pictographic}/u.test(emoji)))
				throw error(400, 'Укажите эмодзи для поиска');
			if (!(await setBroadcastStickerEmoji(id, emoji || null)))
				throw error(404, 'Стикер не найден');
			return json({ ok: true });
		}
		if (action === 'renameGif') {
			const id = text(form, 'id');
			const title = text(form, 'title');
			if (!id || !title || title.length > 120) throw error(400, 'Укажите название GIF');
			if (!(await updateBroadcastGifTitle(id, title))) throw error(404, 'GIF не найден');
			return json({ ok: true });
		}
		if (action === 'attachSticker' || action === 'attachGif') {
			const packId = text(form, 'packId');
			const url = text(form, 'url');
			if (!packId || !url) throw error(400, 'Не указан набор или файл');
			let pathname = '';
			try {
				pathname = new URL(url, 'http://local').pathname.toLowerCase();
			} catch {
				throw error(400, 'Некорректный адрес файла');
			}
			if (action === 'attachSticker') {
				const mediaType = pathname.endsWith('.tgs')
					? 'tgs'
					: pathname.endsWith('.webm')
						? 'webm'
						: /\.(webp|png|jpe?g|gif)$/.test(pathname)
							? 'webp'
							: null;
				if (!mediaType) throw error(400, 'Для стикера подходят webp/png/jpg, .tgs или .webm');
				if (!(await addBroadcastSticker(packId, url, mediaType)))
					throw error(404, 'Набор не найден');
				return json({ ok: true });
			}
			if (!/\.(mp4|webm|mov|m4v)$/.test(pathname)) throw error(400, 'Для GIF подходят mp4/webm');
			const assets = await loadBroadcastChatAssets({ includeInactive: true });
			if (!assets.gifPacks.some((pack) => pack.id === packId))
				throw error(404, 'Набор GIF не найден');
			return json({
				ok: true,
				id: await createBroadcastGif(packId, text(form, 'title') || 'GIF', url)
			});
		}
		throw error(400, 'Неизвестное действие');
	} catch (e) {
		if (e instanceof StorageValidationError) throw error(400, e.message);
		throw e;
	}
};
