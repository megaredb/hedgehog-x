import { resolveChatCapabilities, type ChatCapabilities } from '$lib/chat/permissions';

const BROADCAST_CHAT_WRITE_ACTIONS = new Set([
	'chat',
	'slowMode',
	'pin',
	'purgeUser',
	'mute',
	'unmute'
]);

/** Published replay is immutable: no chat mutations or moderation for any role. */
export function isBroadcastChatReadOnly(kind: string | null | undefined): boolean {
	return kind === 'published';
}

export function broadcastChatCapabilities(input: {
	kind: string | null | undefined;
	chatOpen: boolean;
	muted: boolean;
	canManage: boolean;
}): ChatCapabilities {
	return resolveChatCapabilities({
		chatOpen: input.chatOpen,
		readOnly: isBroadcastChatReadOnly(input.kind),
		muted: input.muted,
		canManage: input.canManage
	});
}

export function canModerateBroadcastChat(
	kind: string | null | undefined,
	canManage: boolean
): boolean {
	return Boolean(canManage) && !isBroadcastChatReadOnly(kind);
}

export function isBroadcastChatWriteAction(action: string): boolean {
	return BROADCAST_CHAT_WRITE_ACTIONS.has(action);
}
