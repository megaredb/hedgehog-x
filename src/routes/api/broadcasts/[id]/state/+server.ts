import { error, json } from '@sveltejs/kit';
import {
	activeBroadcastParticipants,
	activeListenerCount,
	broadcastKind,
	broadcastViewerParticipants,
	canManageBroadcast,
	canReplay,
	getBroadcastIllustrations,
	getBroadcastMoments,
	getMyBroadcastMute,
	hasBroadcastAccess,
	isBroadcastChatOpen,
	listActiveBroadcastMutes,
	listDeletedMessageIds,
	listMessages,
	loadPinnedBroadcastMessage,
	loadPinnedBroadcastMessageAtProgramTime,
	syncBroadcast
} from '$lib/server/broadcasts';
import { isAdminRole } from '$lib/server/admin';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { chatReactionCutoff } from '$lib/entities/broadcast/chat-view';
import { listHostBookmarksForBroadcastItems } from '$lib/server/broadcast-bookmarks';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals, url }) => {
	const currentUser = locals.user;
	if (!currentUser) throw error(401, 'Требуется вход');
	const state = await syncBroadcast(params.id ?? '');
	if (!state) throw error(404, 'Трансляция не найдена');
	assertBroadcastVisible(currentUser, state);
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
	const parsedLimit = Number(url.searchParams.get('limit') ?? Number.NaN);
	const chatLimit =
		Number.isFinite(parsedLimit) && parsedLimit > 0
			? Math.min(Math.floor(parsedLimit), 200)
			: undefined;
	const admin = isAdminRole(currentUser.role);
	const canWatch = await hasBroadcastAccess(currentUser);
	if (!canWatch) {
		throw error(403, 'Нужна активная подписка');
	}

	const now = new Date();
	const canRevealImages = canWatch;
	const canRevealAudio = canWatch && (kind !== 'scheduled' || admin);
	const chatOpen = isBroadcastChatOpen(state, now);
	const after = url.searchParams.get('after');
	const afterId = url.searchParams.get('afterId') ?? undefined;
	const afterDate = after ? new Date(after) : undefined;
	const editedAfterRaw = url.searchParams.get('editedAfter');
	const editedAfterDate = editedAfterRaw ? new Date(editedAfterRaw) : undefined;
	const editedAfter =
		editedAfterDate && !Number.isNaN(editedAfterDate.getTime()) ? editedAfterDate : undefined;
	const canReadChat = chatOpen;
	const mayManage = canManageBroadcast(currentUser, state);

	const [
		listeners,
		participants,
		messages,
		images,
		broadcastMoments,
		hostBookmarksByItem,
		pinnedMessage,
		myMute,
		deletedMessageIds
	] = await Promise.all([
		kind === 'live' || kind === 'scheduled'
			? activeListenerCount(state.id, now)
			: Promise.resolve(0),
		kind === 'live' || kind === 'scheduled'
			? activeBroadcastParticipants(state.id, now)
			: kind === 'published'
				? broadcastViewerParticipants(state.id)
				: Promise.resolve([]),
		canReadChat
			? listMessages(
					state.id,
					state.startedAt,
					afterDate && !Number.isNaN(afterDate.getTime()) ? afterDate : undefined,
					currentUser.id,
					chatLimit,
					undefined,
					afterId,
					undefined,
					{
						reactionsBefore: reactionCutoff ?? undefined,
						editedAfter
					}
				)
			: Promise.resolve([]),
		canRevealImages ? getBroadcastIllustrations(state.id, state) : Promise.resolve([]),
		canRevealImages ? getBroadcastMoments(state.id, state) : Promise.resolve([]),
		canWatch && state.hostUserId ? listHostBookmarksForBroadcastItems(state) : Promise.resolve({}),
		replayProgramTime !== null
			? loadPinnedBroadcastMessageAtProgramTime(
					state.id,
					state.startedAt,
					state.pinnedMessageId,
					replayProgramTime
				)
			: loadPinnedBroadcastMessage(state.id, state.pinnedMessageId),
		getMyBroadcastMute(state.id, currentUser.id, state.endedAt, now),
		listDeletedMessageIds(state.id)
	]);
	const mutedUsers = mayManage ? await listActiveBroadcastMutes(state.id, state.endedAt, now) : [];
	return json(
		{
			broadcast: {
				...state,
				audioUrl: canRevealAudio ? state.audioUrl : '',
				items: canRevealAudio
					? state.items
					: state.items.map((item) => ({ ...item, audioUrl: '' })),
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
			moments: broadcastMoments,
			hostBookmarksByItem,
			chatOpen,
			listeners,
			participants,
			serverNow: now.toISOString(),
			user: { id: currentUser.id, name: currentUser.name, role: currentUser.role }
		},
		{ headers: { 'Cache-Control': 'private, no-store' } }
	);
};
