import { error } from '@sveltejs/kit';
import { sanitizeDisplayName } from '$lib/shared/lib/utils';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { broadcastProgress } from '$lib/server/db';
import {
	activeBroadcastParticipants,
	broadcastMentionableParticipants,
	activeListenerCount,
	broadcastKind,
	broadcastViewerParticipants,
	broadcastViewerCount,
	CHAT_PAGE_SIZE,
	canManageBroadcast,
	getBroadcastIllustrations,
	getBroadcastMoments,
	getMyBroadcastMute,
	hasBroadcastAccess,
	isBroadcastChatOpen,
	listActiveBroadcastMutes,
	listMessages,
	loadPinnedBroadcastMessage,
	syncBroadcast
} from '$lib/server/broadcasts';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { assertBroadcastVisible } from '$lib/server/broadcast-visibility';
import { loadSitePage } from '$lib/server/site-content';
import { loadBroadcastPickerLibrary } from '$lib/server/broadcast-picker-library';
import { loadBroadcastChatAssets } from '$lib/server/broadcast-chat-assets';
import {
	listHostBookmarksForBroadcastItem,
	listHostBookmarksForBroadcastItems
} from '$lib/server/broadcast-bookmarks';
export async function loadBroadcastPage(id: string, viewer: App.Locals['user']) {
	const currentUser = viewer;
	const state = await syncBroadcast(id);
	if (!state) throw error(404, 'Трансляция не найдена');
	const kind = broadcastKind(state);
	const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'author';
	assertBroadcastVisible(currentUser, state);
	if (kind === 'scheduled' && !isAdmin && state.startedAt) {
		throw error(404, 'Трансляция недоступна');
	}
	const isHost = Boolean(currentUser && state.hostUserId === currentUser.id);
	const [
		savedProgressRows,
		subscription,
		canWatch,
		viewersCount,
		supportPage,
		participants,
		mentionableUsers,
		listeners
	] = await Promise.all([
		currentUser
			? db
					.select({
						positionSeconds: broadcastProgress.positionSeconds,
						kind: broadcastProgress.kind,
						isCompleted: broadcastProgress.isCompleted,
						updatedAt: broadcastProgress.updatedAt
					})
					.from(broadcastProgress)
					.where(
						and(eq(broadcastProgress.userId, currentUser.id), eq(broadcastProgress.broadcastId, id))
					)
					.limit(1)
			: Promise.resolve([]),
		currentUser ? getSubscriptionSummary(currentUser.id) : Promise.resolve(null),
		currentUser ? hasBroadcastAccess(currentUser) : Promise.resolve(false),
		kind === 'published' ? broadcastViewerCount(state.id) : Promise.resolve(0),
		loadSitePage('support'),
		kind === 'live' || kind === 'scheduled'
			? activeBroadcastParticipants(state.id)
			: kind === 'published'
				? broadcastViewerParticipants(state.id)
				: Promise.resolve([]),
		kind === 'live' || kind === 'scheduled' || kind === 'published'
			? broadcastMentionableParticipants(state.id)
			: Promise.resolve([]),
		kind === 'live' || kind === 'scheduled' ? activeListenerCount(state.id) : Promise.resolve(0)
	]);

	const savedProgress = savedProgressRows[0] ?? null;
	const subscribed = Boolean(subscription?.active);
	const canRevealImages = canWatch;
	const canRevealAudio = canWatch && (kind !== 'scheduled' || isAdmin);
	const canReadChat = canWatch && isBroadcastChatOpen(state);
	const canManage = canManageBroadcast(currentUser, state);
	const hostLibrary = canManage && kind === 'live' ? await loadBroadcastPickerLibrary() : [];
	const support = (supportPage.data as { support?: Record<string, unknown> }).support ?? null;

	const [
		latestMessages,
		illustrations,
		pinnedMessage,
		myMute,
		mutedUsers,
		hostBookmarks,
		hostBookmarksByItem,
		broadcastMoments,
		chatAssets
	] = await Promise.all([
		canReadChat
			? listMessages(state.id, state.startedAt, undefined, currentUser?.id, CHAT_PAGE_SIZE + 1)
			: Promise.resolve([]),
		canRevealImages ? getBroadcastIllustrations(state.id, state) : Promise.resolve([]),
		canWatch ? loadPinnedBroadcastMessage(state.id, state.pinnedMessageId) : Promise.resolve(null),
		currentUser
			? getMyBroadcastMute(state.id, currentUser.id, state.endedAt)
			: Promise.resolve(null),
		canManage ? listActiveBroadcastMutes(state.id, state.endedAt) : Promise.resolve([]),
		canWatch && state.hostUserId ? listHostBookmarksForBroadcastItem(state) : Promise.resolve([]),
		canWatch && state.hostUserId ? listHostBookmarksForBroadcastItems(state) : Promise.resolve({}),
		canRevealImages ? getBroadcastMoments(state.id, state) : Promise.resolve([]),
		loadBroadcastChatAssets()
	]);

	const hasMoreMessages = latestMessages.length > CHAT_PAGE_SIZE;
	const messages = hasMoreMessages ? latestMessages.slice(1) : latestMessages;
	const images = canRevealImages
		? [
				...(state.coverUrl
					? [
							{
								id: 'cover',
								key: 'cover',
								itemId: null,
								itemIndex: null,
								chapterId: null,
								versionId: null,
								imageUrl: state.coverUrl,
								caption: 'Обложка',
								showAtSeconds: 0,
								programStartSeconds: 0,
								programTimeSeconds: 0,
								sortOrder: -1,
								isCover: true
							}
						]
					: []),
				...illustrations
			]
		: [];
	const publicBroadcast = canRevealAudio
		? state
		: {
				...state,
				audioUrl: '',
				items: state.items.map((item) => ({ ...item, audioUrl: '' }))
			};
	return {
		broadcast: publicBroadcast,
		kind,
		canWatch,
		savedProgress,
		isAdmin,
		isHost,
		canManage,
		hostLibrary,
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
		mentionableUsers,
		listeners,
		support,
		images,
		moments: broadcastMoments,
		chatAssets,
		hostBookmarks,
		hostBookmarksByItem,
		serverNow: new Date(),
		user: currentUser
			? {
					id: currentUser.id,
					name: currentUser.name,
					displayName: sanitizeDisplayName(currentUser.customName?.trim() || currentUser.name)
				}
			: null
	};
}

export type BroadcastPageData = Awaited<ReturnType<typeof loadBroadcastPage>>;
