import { error } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { bookmarks, broadcastProgress } from '$lib/server/db/schema';
import {
	activeBroadcastParticipants,
	activeListenerCount,
	broadcastKind,
	broadcastViewerParticipants,
	broadcastViewerCount,
	CHAT_PAGE_SIZE,
	getBroadcastIllustrations,
	getMyBroadcastMute,
	hasBroadcastAccess,
	isBroadcastChatOpen,
	listActiveBroadcastMutes,
	listMessages,
	loadPinnedBroadcastMessage,
	syncBroadcast
} from '$lib/server/broadcasts';
import { canManageCommunityBroadcast } from '$lib/server/subscription-access';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { loadSitePage } from '$lib/server/site-content';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const currentUser = locals.user;
	const state = await syncBroadcast(params.id);
	if (!state) throw error(404, 'Трансляция не найдена');
	const kind = broadcastKind(state);
	const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'author';
	assertBroadcastVisible(currentUser, state);
	if (kind === 'scheduled' && !isAdmin && state.startedAt) {
		throw error(404, 'Трансляция недоступна');
	}
	const savedProgress = currentUser
		? ((
				await db
					.select({
						positionSeconds: broadcastProgress.positionSeconds,
						kind: broadcastProgress.kind,
						isCompleted: broadcastProgress.isCompleted,
						updatedAt: broadcastProgress.updatedAt
					})
					.from(broadcastProgress)
					.where(
						and(
							eq(broadcastProgress.userId, currentUser.id),
							eq(broadcastProgress.broadcastId, params.id)
						)
					)
					.limit(1)
			)[0] ?? null)
		: null;

	const subscription = currentUser ? await getSubscriptionSummary(currentUser.id) : null;
	const subscribed = Boolean(subscription?.active);
	const canWatch = Boolean(currentUser && (await hasBroadcastAccess(currentUser)));
	const canRevealImages = canWatch;
	const canRevealAudio = canWatch && (kind !== 'scheduled' || isAdmin);
	const canReadChat = canWatch && isBroadcastChatOpen(state);
	const [latestMessages, illustrations] = await Promise.all([
		canReadChat
			? listMessages(state.id, state.startedAt, undefined, currentUser?.id, CHAT_PAGE_SIZE + 1)
			: Promise.resolve([]),
		canRevealImages ? getBroadcastIllustrations(state.id) : Promise.resolve([])
	]);
	const hasMoreMessages = latestMessages.length > CHAT_PAGE_SIZE;
	const viewersCount = kind === 'published' ? await broadcastViewerCount(state.id) : 0;
	const supportPage = await loadSitePage('support');
	const support = (supportPage.data as { support?: Record<string, unknown> }).support ?? null;
	const participants =
		kind === 'live' || kind === 'scheduled'
			? await activeBroadcastParticipants(state.id)
			: kind === 'published'
				? await broadcastViewerParticipants(state.id)
				: [];
	const listeners =
		kind === 'live' || kind === 'scheduled' ? await activeListenerCount(state.id) : 0;
	const messages = hasMoreMessages ? latestMessages.slice(1) : latestMessages;
	const images = canRevealImages
		? [
				...(state.coverUrl
					? [
							{
								id: 'cover',
								imageUrl: state.coverUrl,
								caption: 'Обложка',
								showAtSeconds: 0,
								sortOrder: -1
							}
						]
					: []),
				...illustrations
			]
		: [];
	const isHost = Boolean(currentUser && state.hostUserId === currentUser.id);
	const canManage =
		isAdmin ||
		(isHost &&
			currentUser != null &&
			(await canManageCommunityBroadcast(currentUser.id, currentUser.role)));
	const [pinnedMessage, myMute, mutedUsers] = await Promise.all([
		canWatch ? loadPinnedBroadcastMessage(state.id, state.pinnedMessageId) : Promise.resolve(null),
		currentUser
			? getMyBroadcastMute(state.id, currentUser.id, state.endedAt)
			: Promise.resolve(null),
		canManage ? listActiveBroadcastMutes(state.id, state.endedAt) : Promise.resolve([])
	]);
	const hostBookmarks =
		canWatch && state.hostUserId
			? await db
					.select({
						id: bookmarks.id,
						versionId: bookmarks.versionId,
						timestampSeconds: bookmarks.timestampSeconds,
						endTimestampSeconds: bookmarks.endTimestampSeconds,
						note: bookmarks.note
					})
					.from(bookmarks)
					.where(
						and(eq(bookmarks.userId, state.hostUserId), eq(bookmarks.chapterId, state.chapterId))
					)
					.orderBy(asc(bookmarks.timestampSeconds))
			: [];
	const publicBroadcast = canRevealAudio ? state : { ...state, audioUrl: '' };
	return {
		broadcast: publicBroadcast,
		kind,
		canWatch,
		savedProgress,
		isAdmin,
		isHost,
		canManage,
		isAuthenticated: Boolean(currentUser),
		subscribed,
		chatEnabled: state.chatEnabled,
		chatOpen: canReadChat,
		messages,
		pinnedMessage,
		myMute,
		mutedUsers,
		hasMoreMessages,
		viewersCount,
		participants,
		listeners,
		support,
		images,
		hostBookmarks,
		serverNow: new Date(),
		user: currentUser ? { id: currentUser.id, name: currentUser.name } : null
	};
};
