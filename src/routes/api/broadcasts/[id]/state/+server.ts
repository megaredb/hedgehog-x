import { error, json } from '@sveltejs/kit';
import {
	activeBroadcastParticipants,
	activeListenerCount,
	broadcastKind,
	broadcastViewerParticipants,
	canManageBroadcast,
	canReplay,
	getBroadcastIllustrations,
	getMyBroadcastMute,
	hasBroadcastAccess,
	isBroadcastChatOpen,
	listActiveBroadcastMutes,
	listDeletedMessageIds,
	listMessages,
	loadPinnedBroadcastMessage,
	syncBroadcast
} from '$lib/server/broadcasts';
import { isAdminRole } from '$lib/server/admin';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { canManageCommunityBroadcast } from '$lib/server/subscription-access';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals, url }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
	const kind = broadcastKind(state);
	const admin = isAdminRole(currentUser.role);
	const canWatch = await hasBroadcastAccess(currentUser);
	if (!canWatch) {
		throw error(403, 'Нужна активная подписка');
	}

	const now = new Date();
	const canRevealImages = canWatch;
	const canRevealAudio = canWatch && (kind !== 'scheduled' || admin);
	const chatOpen = isBroadcastChatOpen(state, now);
	const listeners =
		kind === 'live' || kind === 'scheduled' ? await activeListenerCount(state.id, now) : 0;
	const participants =
		kind === 'live' || kind === 'scheduled'
			? await activeBroadcastParticipants(state.id, now)
			: kind === 'published'
				? await broadcastViewerParticipants(state.id)
				: [];
	const after = url.searchParams.get('after');
	const afterId = url.searchParams.get('afterId') ?? undefined;
	const afterDate = after ? new Date(after) : undefined;
	const canReadChat = chatOpen;
	const canManage =
		canManageBroadcast(currentUser, state) &&
		(await canManageCommunityBroadcast(currentUser.id, currentUser.role));
	const [messages, images, pinnedMessage, myMute, mutedUsers, deletedMessageIds] =
		await Promise.all([
			canReadChat
				? listMessages(
						state.id,
						state.startedAt,
						afterDate && !Number.isNaN(afterDate.getTime()) ? afterDate : undefined,
						currentUser.id,
						undefined,
						undefined,
						afterId
					)
				: Promise.resolve([]),
			canRevealImages ? getBroadcastIllustrations(state.id) : Promise.resolve([]),
			loadPinnedBroadcastMessage(state.id, state.pinnedMessageId),
			getMyBroadcastMute(state.id, currentUser.id, state.endedAt, now),
			canManage ? listActiveBroadcastMutes(state.id, state.endedAt, now) : Promise.resolve([]),
			listDeletedMessageIds(state.id)
		]);

	return json({
		broadcast: {
			...state,
			audioUrl: canRevealAudio ? state.audioUrl : '',
			scheduledStartAt: state.scheduledStartAt.toISOString(),
			startedAt: state.startedAt?.toISOString() ?? null,
			endedAt: state.endedAt?.toISOString() ?? null,
			publishedAt: state.publishedAt?.toISOString() ?? null,
			kind,
			canReplay: canReplay(state)
		},
		messages,
		deletedMessageIds,
		pinnedMessage,
		myMute,
		mutedUsers,
		images,
		chatOpen,
		listeners,
		participants,
		serverNow: now.toISOString(),
		user: { id: currentUser.id, name: currentUser.name, role: currentUser.role }
	});
};
