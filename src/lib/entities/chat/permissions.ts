/** Pure capability model: adapters supply the room state, UI and server consume the result. */
export interface ChatCapabilities {
	readOnly: boolean;
	canRead: boolean;
	canInteract: boolean;
	canModerate: boolean;
}

export interface ChatCapabilityContext {
	chatOpen: boolean;
	readOnly: boolean;
	muted: boolean;
	canManage: boolean;
}

export function resolveChatCapabilities(context: ChatCapabilityContext): ChatCapabilities {
	const readOnly = Boolean(context.readOnly);
	const chatOpen = Boolean(context.chatOpen);
	return {
		readOnly,
		canRead: chatOpen,
		canInteract: chatOpen && !readOnly && !context.muted,
		canModerate: Boolean(context.canManage) && !readOnly
	};
}
