import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import {
	CHAT_SLOW_MODE_OPTIONS,
	MUTE_DURATIONS_MINUTES,
	type MuteDurationMinutes
} from '$lib/entities/chat';
import {
	canPerformBroadcastHostAction,
	isBroadcastChatModerationAction
} from '$lib/server/broadcast-access';
import {
	assertBroadcastChatWritable,
	isBroadcastChatWriteAction
} from '$lib/server/broadcast-chat-policy';
import { canManageCommunityBroadcast } from '$lib/server/subscription-access';
import { listHostBookmarksForBroadcastItems } from '$lib/server/broadcast-bookmarks';
import {
	addBroadcastProgramItems,
	canManageBroadcast,
	getBroadcastIllustrations,
	getBroadcastMoments,
	listActiveBroadcastMutes,
	loadBroadcastState,
	loadPinnedBroadcastMessage,
	muteBroadcastUser,
	purgeUserBroadcastMessages,
	removeBroadcastProgramItem,
	reorderBroadcastProgramItems,
	setBroadcastAutoStart,
	setBroadcastChatEnabled,
	setBroadcastIllustration,
	setBroadcastPinnedMessage,
	setBroadcastPlayback,
	setBroadcastPlaybackRate,
	setBroadcastSlowMode,
	switchBroadcastItem,
	undoLastBroadcastHostPlayback,
	unmuteBroadcastUser
} from '$lib/server/broadcasts';
import { sendSystemNotificationToUser } from '$lib/server/notifications';
import { runBroadcastHostCommand } from '$lib/server/broadcast-host-command';
import { requireJsonBody } from '$lib/server/validation';
import type { RequestHandler } from './$types';

const hostBodySchema = z.looseObject({ action: z.unknown().optional() });

export const POST: RequestHandler = async ({ params, locals, request }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	const state = await loadBroadcastState(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	if (!canManageBroadcast(currentUser, state)) throw error(403, 'Недостаточно прав');

	const payload = await requireJsonBody(request, hostBodySchema);
	const action = typeof payload.action === 'string' ? payload.action : '';
	if (!action) throw error(400, 'Не указано действие');
	if (isBroadcastChatWriteAction(action)) {
		assertBroadcastChatWritable(state);
	}
	const hasHostingAccess = isBroadcastChatModerationAction(action)
		? false
		: await canManageCommunityBroadcast(currentUser.id, currentUser.role);
	if (!canPerformBroadcastHostAction(currentUser, state, action, hasHostingAccess)) {
		throw error(403, 'Нужна активная подписка');
	}

	let deletedIds: string[] | undefined;

	switch (action) {
		case 'start':
		case 'end': {
			// Same server command as the /broadcasts form actions.
			const result = await runBroadcastHostCommand(currentUser, action, state.id);
			if (!result.ok) throw error(result.status, result.error);
			break;
		}
		case 'seek': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			const position = Number(payload.positionSeconds);
			if (!Number.isFinite(position)) throw error(400, 'Некорректная позиция');
			await setBroadcastPlayback(state.id, position, Boolean(payload.playing));
			break;
		}
		case 'undoSeek': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			const reverted = await undoLastBroadcastHostPlayback(state.id);
			if (!reverted) throw error(409, 'Перемотка уже недоступна для отмены');
			break;
		}
		case 'switchItem': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			if (!state.hostUserId) throw error(400, 'Недоступно для официальной трансляции');
			if (!state.startedAt) throw error(400, 'Трансляция ещё не начата');
			const itemId = typeof payload.itemId === 'string' ? payload.itemId.trim() : '';
			if (!itemId || itemId.length > 36) throw error(400, 'Не указана глава');
			if (!state.items.some((item) => item.id === itemId)) {
				throw error(404, 'Глава плейлиста не найдена');
			}
			const rawPosition = payload.positionSeconds ?? payload.position ?? 0;
			const position = Number(rawPosition);
			if (!Number.isFinite(position)) throw error(400, 'Некорректная позиция');
			const playing = typeof payload.playing === 'boolean' ? payload.playing : undefined;
			const switched = await switchBroadcastItem(state.id, itemId, position, playing);
			if (!switched) throw error(400, 'Не удалось переключить главу');
			break;
		}
		case 'autoStart': {
			if (state.startedAt || state.endedAt) {
				throw error(400, 'Автозапуск можно менять только до старта');
			}
			const enabled = typeof payload.enabled === 'boolean' ? payload.enabled : undefined;
			const updated = await setBroadcastAutoStart(state.id, enabled);
			if (!updated) throw error(400, 'Не удалось изменить автозапуск');
			break;
		}
		case 'addItems': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			if (!state.startedAt) throw error(400, 'Трансляция ещё не начата');
			if (!Array.isArray(payload.chapterIds)) throw error(400, 'Не указаны главы');
			const chapterIds = payload.chapterIds
				.filter((id): id is string => typeof id === 'string')
				.map((id) => id.trim())
				.filter(Boolean);
			if (chapterIds.length === 0 || chapterIds.length !== payload.chapterIds.length) {
				throw error(400, 'Некорректный список глав');
			}
			if (chapterIds.length > 100) throw error(400, 'Слишком много глав для добавления');
			const updated = await addBroadcastProgramItems(state.id, chapterIds);
			if (!updated) throw error(400, 'Не удалось добавить главы в программу');
			break;
		}
		case 'removeItem': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			if (!state.startedAt) throw error(400, 'Трансляция ещё не начата');
			const itemId = typeof payload.itemId === 'string' ? payload.itemId.trim() : '';
			if (!itemId || itemId.length > 36) throw error(400, 'Не указана глава');
			const updated = await removeBroadcastProgramItem(state.id, itemId);
			if (!updated) throw error(400, 'Можно убрать только ещё не прозвучавшую главу');
			break;
		}
		case 'reorderItems': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			if (!state.startedAt) throw error(400, 'Трансляция ещё не начата');
			if (!Array.isArray(payload.itemIds)) throw error(400, 'Не указан порядок глав');
			const itemIds = payload.itemIds
				.filter((id): id is string => typeof id === 'string')
				.map((id) => id.trim())
				.filter(Boolean);
			if (itemIds.length !== state.items.length || itemIds.length !== payload.itemIds.length) {
				throw error(400, 'Некорректный порядок программы');
			}
			if (itemIds.length > 100) throw error(400, 'Слишком много глав для изменения порядка');
			const updated = await reorderBroadcastProgramItems(state.id, itemIds);
			if (!updated) throw error(400, 'Можно менять порядок только непрослушанных глав и томов');
			break;
		}
		case 'setPlaybackRate': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			if (!state.hostUserId) throw error(400, 'Недоступно для официальной трансляции');
			const rawRate = payload.rate ?? payload.playbackRate;
			const rate = Number(rawRate);
			if (!Number.isFinite(rate)) throw error(400, 'Некорректная скорость');
			const updated = await setBroadcastPlaybackRate(state.id, rate);
			if (!updated) throw error(400, 'Не удалось изменить скорость');
			break;
		}
		case 'illustration': {
			if (state.endedAt) throw error(400, 'Трансляция уже завершена');
			const illustrationId =
				typeof payload.illustrationId === 'string' && payload.illustrationId.length <= 128
					? payload.illustrationId
					: null;
			const updated = await setBroadcastIllustration(state.id, illustrationId);
			if (!updated) throw error(400, 'Иллюстрация не найдена');
			break;
		}
		case 'chat': {
			await setBroadcastChatEnabled(state.id, payload.enabled !== false);
			break;
		}
		case 'slowMode': {
			const seconds = Number(payload.seconds);
			if (!(CHAT_SLOW_MODE_OPTIONS as readonly number[]).includes(seconds)) {
				throw error(400, 'Некорректная задержка медленного режима');
			}
			await setBroadcastSlowMode(state.id, seconds);
			break;
		}
		case 'pin': {
			const messageId =
				typeof payload.messageId === 'string' && payload.messageId.length <= 36
					? payload.messageId
					: null;
			const ok = await setBroadcastPinnedMessage(state.id, messageId, currentUser.id);
			if (!ok) throw error(404, 'Сообщение для закрепления не найдено');
			break;
		}
		case 'purgeUser': {
			const targetUserId =
				typeof payload.targetUserId === 'string' ? payload.targetUserId.trim() : '';
			if (!targetUserId) throw error(400, 'Не указан пользователь');
			const purged = await purgeUserBroadcastMessages(
				state.id,
				targetUserId,
				currentUser.id,
				state.hostUserId
			);
			if (!purged.ok) {
				if (purged.error === 'self') {
					throw error(400, 'Нельзя удалить собственные сообщения этим действием');
				}
				if (purged.error === 'not_found') throw error(404, 'Пользователь не найден');
				throw error(403, 'Нельзя удалить сообщения ведущего или администратора');
			}
			deletedIds = purged.deletedIds;
			break;
		}
		case 'mute': {
			const targetUserId =
				typeof payload.targetUserId === 'string' ? payload.targetUserId.trim() : '';
			if (!targetUserId) throw error(400, 'Не указан пользователь');
			const rawDuration = payload.durationMinutes;
			let duration: MuteDurationMinutes = null;
			if (rawDuration !== null && rawDuration !== undefined) {
				const parsed = Number(rawDuration);
				if (!(MUTE_DURATIONS_MINUTES as readonly number[]).includes(parsed)) {
					throw error(400, 'Недопустимая длительность ограничения');
				}
				duration = parsed as 5 | 15;
			}
			const res = await muteBroadcastUser(
				state.id,
				targetUserId,
				currentUser.id,
				duration,
				state.hostUserId,
				typeof payload.reason === 'string' ? payload.reason : null
			);
			if (!res.ok) {
				if (res.error === 'self') throw error(400, 'Нельзя ограничить самого себя');
				if (res.error === 'not_found') throw error(404, 'Пользователь не найден');
				throw error(403, 'Нельзя ограничить ведущего или администратора');
			}
			const reason =
				typeof payload.reason === 'string' && payload.reason.trim()
					? payload.reason.trim().slice(0, 240)
					: null;
			await sendSystemNotificationToUser({
				userId: targetUserId,
				title: 'Вы ограничены в чате трансляции',
				body:
					state.title +
					'\nОграничение чата: ' +
					(duration === null ? 'до конца трансляции' : 'на ' + duration + ' минут') +
					(reason ? '\nПричина: ' + reason : ''),
				href: '/broadcasts/' + encodeURIComponent(state.id)
			});
			break;
		}
		case 'unmute': {
			const targetUserId =
				typeof payload.targetUserId === 'string' ? payload.targetUserId.trim() : '';
			if (!targetUserId) throw error(400, 'Не указан пользователь');
			const unmuted = await unmuteBroadcastUser(state.id, targetUserId);
			if (unmuted) {
				await sendSystemNotificationToUser({
					userId: targetUserId,
					title: 'Ограничение чата снято',
					body: state.title + '\nВы снова можете писать в чат трансляции.',
					href: '/broadcasts/' + encodeURIComponent(state.id)
				});
			}
			break;
		}
		default:
			throw error(400, 'Неизвестное действие');
	}

	const updated = await loadBroadcastState(state.id);
	const [pinnedMessage, mutedUsers, images, moments, hostBookmarksByItem] = await Promise.all([
		updated
			? loadPinnedBroadcastMessage(updated.id, updated.pinnedMessageId)
			: Promise.resolve(null),
		updated ? listActiveBroadcastMutes(updated.id, updated.endedAt) : Promise.resolve([]),
		updated ? getBroadcastIllustrations(updated.id, updated) : Promise.resolve([]),
		updated ? getBroadcastMoments(updated.id, updated) : Promise.resolve([]),
		updated && updated.hostUserId
			? listHostBookmarksForBroadcastItems(updated)
			: Promise.resolve({})
	]);
	return json(
		{
			ok: true,
			broadcast: updated,
			pinnedMessage,
			mutedUsers,
			images,
			moments,
			hostBookmarksByItem,
			...(deletedIds ? { deletedIds } : {})
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
