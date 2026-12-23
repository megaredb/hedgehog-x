import {
	broadcastKind,
	broadcastPlaybackPosition,
	canJoinLive,
	canReplay,
	CHAT_EARLY_OPEN_MS,
	isBroadcastChatOpen,
	validateChatBody,
	validateChatBodyDetailed,
	allowedChatHosts,
	MAX_CHAT_LENGTH,
	CHAT_RATE_LIMIT,
	CHAT_RATE_WINDOW_MS,
	type BroadcastKind,
	type BroadcastState
} from '$lib/broadcasts/domain';
export {
	broadcastKind,
	broadcastPlaybackPosition,
	canJoinLive,
	canReplay,
	CHAT_EARLY_OPEN_MS,
	isBroadcastChatOpen,
	validateChatBody,
	validateChatBodyDetailed,
	allowedChatHosts,
	MAX_CHAT_LENGTH,
	CHAT_RATE_LIMIT,
	CHAT_RATE_WINDOW_MS,
	type BroadcastKind,
	type BroadcastState
};

export { getBroadcastIllustrations, getChapterIllustrations } from './broadcast-illustrations';
export { getBroadcastMoments } from './broadcast-moments';
export {
	canManageBroadcast,
	hasBroadcastAccess,
	hasBroadcastSubscription,
	isBroadcastHost
} from './broadcast-access';
export {
	loadBroadcastProgress,
	saveBroadcastProgress,
	type StoredBroadcastProgress
} from './broadcast-progress';

export {
	CHAT_PAGE_SIZE,
	addMessage,
	chatRateLimitMessage,
	deleteBroadcastMessage,
	editBroadcastMessage,
	getMyBroadcastMute,
	listActiveBroadcastMutes,
	listDeletedMessageIds,
	listMessages,
	loadPinnedBroadcastMessage,
	loadPinnedBroadcastMessageAtProgramTime,
	muteBroadcastUser,
	purgeUserBroadcastMessages,
	setBroadcastPinnedMessage,
	unmuteBroadcastUser,
	type AddMessageResult,
	type ChatMessage
} from './broadcast-chat';

export {
	broadcastExists,
	invalidateActiveBroadcastCache,
	loadActiveBroadcast,
	loadBroadcastState,
	markBroadcastEnded,
	markBroadcastStarted,
	publishBroadcast,
	syncBroadcast
} from './broadcast-state';

export {
	addBroadcastProgramItems,
	removeBroadcastProgramItem,
	reorderBroadcastProgramItems,
	setBroadcastAutoStart,
	setBroadcastChatEnabled,
	setBroadcastIllustration,
	setBroadcastPlayback,
	setBroadcastPlaybackRate,
	setBroadcastSlowMode,
	switchBroadcastItem
} from './broadcast-host';
export {
	ACTIVE_LISTENER_WINDOW_MS,
	activeBroadcastParticipants,
	activeListenerCount,
	broadcastViewerCount,
	broadcastViewerParticipants,
	leaveListener,
	recordBroadcastView,
	touchBroadcastView,
	touchListener,
	type BroadcastParticipant
} from './broadcast-audience';
