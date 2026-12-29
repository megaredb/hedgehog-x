import type { ChatPinnedMessage } from '$lib/entities/chat';

export const PINNED_BANNER_UNPIN_TITLE = 'Открепить';
export const PINNED_BANNER_UNPIN_ARIA = 'Открепить закреплённое сообщение';

export type PinnedByFormatter = (name: string) => string;

export interface ChatPinnedBannerView {
	visible: boolean;
	canUnpin: boolean;
}

/** Author label: a caller-provided formatter wins over the raw chat name. */
export function pinnedAuthorName(name: string, pinnedBy?: PinnedByFormatter): string {
	return pinnedBy ? pinnedBy(name) : name;
}

/** Unpin is shown only for a moderator who actually passed an unpin handler. */
export function chatPinnedBannerView(
	pinnedMessage: ChatPinnedMessage | null | undefined,
	canModerateChat: boolean,
	onUnpin?: () => void
): ChatPinnedBannerView {
	return {
		visible: Boolean(pinnedMessage),
		canUnpin: Boolean(pinnedMessage) && canModerateChat && typeof onUnpin === 'function'
	};
}
