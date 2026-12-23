import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import {
	addMessage,
	broadcastKind,
	broadcastPlaybackPosition,
	canManageBroadcast,
	getBroadcastIllustrations,
	getBroadcastMoments,
	isBroadcastChatOpen,
	CHAT_PAGE_SIZE,
	hasBroadcastAccess,
	listMessages,
	syncBroadcast,
	validateChatBodyDetailed
} from '$lib/server/broadcasts';
import { chatReactionCutoff } from '$lib/entities/broadcast/chat-view';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { assertBroadcastChatWritable } from '$lib/server/broadcast-chat-policy';
import { loadBroadcastChatAssets } from '$lib/server/broadcast-chat-assets';
import { jsonError } from '$lib/server/http-json';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const messageBodySchema = z.looseObject({
	body: z.unknown().optional(),
	stickerId: z.unknown().optional(),
	gifId: z.unknown().optional(),
	replyToId: z.unknown().optional(),
	illustrationIds: z.unknown().optional(),
	momentKeys: z.unknown().optional()
});

export const POST: RequestHandler = async ({ params, locals, request, url }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	assertBroadcastChatWritable(state);
	if (!state.chatEnabled) throw error(403, 'Чат отключён');
	if (!isBroadcastChatOpen(state)) throw error(409, 'Чат откроется за час до начала трансляции');
	const payload = await requireJsonBody(request, messageBodySchema);
	const stickerId =
		typeof payload.stickerId === 'string' && payload.stickerId.trim().length <= 36
			? payload.stickerId.trim() || null
			: null;
	const gifId =
		typeof payload.gifId === 'string' && payload.gifId.trim().length <= 36
			? payload.gifId.trim() || null
			: null;
	if (stickerId && gifId) throw error(400, 'Можно прикрепить только стикер или GIF');
	const validation = validateChatBodyDetailed(payload.body, url.hostname);
	if (validation.error === 'empty' && !stickerId && !gifId) throw error(400, 'Введите сообщение');
	if (validation.error === 'too_long')
		throw error(400, 'Сообщение слишком длинное: максимум 500 символов');
	if (validation.error === 'invalid_link')
		throw error(400, 'Ссылки разрешены только на Telegram, Boosty, Discord или HEDGEHOG.INC');
	const body = validation.error === 'empty' ? '' : validation.text;
	const replyToId =
		typeof payload.replyToId === 'string' && payload.replyToId.length <= 36
			? payload.replyToId
			: undefined;
	const rawIllustrationIds: unknown[] = Array.isArray(payload.illustrationIds)
		? payload.illustrationIds
		: [];
	const illustrationIds: string[] = [
		...new Set(rawIllustrationIds.filter((id): id is string => typeof id === 'string'))
	].slice(0, 10);
	const broadcastImages = await getBroadcastIllustrations(state.id, state);
	const allowedIllustrationIds = new Set([
		...(state.coverUrl ? ['cover'] : []),
		...broadcastImages.map((image) => image.id)
	]);
	if (illustrationIds.some((id) => !allowedIllustrationIds.has(id)))
		throw error(400, 'Иллюстрация не найдена');
	const rawMomentKeys: unknown[] = Array.isArray(payload.momentKeys) ? payload.momentKeys : [];
	const momentKeys: string[] = [
		...new Set(rawMomentKeys.filter((key): key is string => typeof key === 'string'))
	].slice(0, 10);
	const allowedMomentKeys = new Set(
		(await getBroadcastMoments(state.id, state)).map((moment) => moment.key)
	);
	if (momentKeys.some((key) => !allowedMomentKeys.has(key))) throw error(400, 'Момент не найден');
	if (stickerId || gifId) {
		const assets = await loadBroadcastChatAssets();
		const allowedStickerIds = new Set(
			assets.stickerPacks.flatMap((pack) => pack.stickers.map((sticker) => sticker.id))
		);
		const allowedGifIds = new Set(
			assets.gifPacks.flatMap((pack) => pack.gifs.map((gif) => gif.id))
		);
		if (stickerId && !allowedStickerIds.has(stickerId)) throw error(400, 'Стикер не найден');
		if (gifId && !allowedGifIds.has(gifId)) throw error(400, 'GIF не найден');
	}
	const now = new Date();
	const offsetSeconds =
		broadcastPlaybackPosition(state, now) ??
		(state.startedAt ? Math.max(0, (now.getTime() - state.startedAt.getTime()) / 1000) : 0);
	const bypassLimits = canManageBroadcast(currentUser, state);
	const result = await addMessage(
		state.id,
		currentUser.id,
		body,
		url.hostname,
		replyToId,
		illustrationIds,
		offsetSeconds,
		{
			slowModeSeconds: state.chatSlowModeSeconds ?? 0,
			bypassLimits,
			endedAt: state.endedAt,
			taggedMomentKeys: momentKeys,
			stickerId,
			gifId
		}
	);
	if (!result.message) {
		if (result.error === 'reply_not_found') throw error(400, 'Сообщение для ответа не найдено');
		if (result.error === 'muted') {
			const msg = result.mute.untilEnd
				? 'Вы ограничены в чате этой трансляции'
				: `Вы ограничены в чате до ${new Date(result.mute.expiresAt!).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
			return jsonError(403, 'muted', msg, {
				legacyError: 'muted',
				extra: { mute: result.mute }
			});
		}
		if (result.error === 'slow_mode') {
			return jsonError(
				429,
				'slow_mode',
				`Медленный режим: подождите ${result.retryAfterSeconds} с`,
				{
					legacyError: 'slow_mode',
					extra: { retryAfterSeconds: result.retryAfterSeconds },
					headers: { 'Retry-After': String(result.retryAfterSeconds) }
				}
			);
		}
		throw error(429, 'Слишком много сообщений, подождите немного');
	}
	const message = result.message;
	return json({
		message: {
			...message,
			createdAt: message.createdAt.toISOString(),
			offsetSeconds: Math.round(offsetSeconds)
		}
	});
};
export const GET: RequestHandler = async ({ params, locals, url }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	if (!(await hasBroadcastAccess(currentUser))) throw error(403, 'Нужна подписка');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	if (!state.chatEnabled) throw error(409, 'Чат недоступен');
	if (!isBroadcastChatOpen(state)) throw error(409, 'Чат недоступен');
	const beforeRaw = url.searchParams.get('before');
	const beforeId = url.searchParams.get('beforeId') ?? undefined;
	const before = beforeRaw ? new Date(beforeRaw) : undefined;
	if (beforeRaw && (!before || Number.isNaN(before.getTime())))
		throw error(400, 'Некорректная дата');
	const kind = broadcastKind(state);
	const programTimeRaw = url.searchParams.get('programTime');
	const parsedProgramTime = programTimeRaw === null ? null : Number(programTimeRaw);
	const replayProgramTime =
		kind === 'published' &&
		parsedProgramTime !== null &&
		Number.isFinite(parsedProgramTime) &&
		parsedProgramTime >= 0
			? Math.floor(parsedProgramTime)
			: null;
	const reactionCutoff =
		replayProgramTime !== null ? chatReactionCutoff(state.startedAt, replayProgramTime) : null;
	const rows = await listMessages(
		state.id,
		state.startedAt,
		undefined,
		currentUser.id,
		CHAT_PAGE_SIZE + 1,
		before,
		undefined,
		beforeId,
		{ reactionsBefore: reactionCutoff ?? undefined }
	);
	const hasMore = rows.length > CHAT_PAGE_SIZE;
	return json({ messages: hasMore ? rows.slice(1) : rows, hasMore });
};
