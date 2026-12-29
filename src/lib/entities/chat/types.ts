/** Generic chat entity types shared by every chat surface. */
export interface ChatStickerAttachment {
	id: string;
	mediaUrl: string;
	mediaType: 'webp' | 'tgs' | 'webm';
	packTitle: string | null;
}

export interface ChatGifAttachment {
	id: string;
	title: string;
	mediaUrl: string;
}

/** Stable room reference. Broadcast pages map their id to a broadcast room. */
export interface ChatRoomRef {
	kind: 'broadcast' | 'site';
	id: string;
}

/** Fields common to any chat message. Broadcast timing/tags live in the broadcast extension. */
export interface ChatMessage<TDate = Date | string> {
	id: string;
	userId: string | null;
	name: string;
	role?: string;
	avatar: string | null;
	body: string;
	createdAt: TDate;
	replyToId?: string | null;
	replyToName?: string | null;
	replyToBody?: string | null;
	linkUrl?: string | null;
	linkTitle?: string | null;
	linkDescription?: string | null;
	linkImage?: string | null;
	editedAt?: TDate | null;
	sticker?: ChatStickerAttachment | null;
	gif?: ChatGifAttachment | null;
	reactions?: Record<string, number>;
	myReaction?: string | null;
}

export interface ChatPinnedMessage {
	id: string;
	userId: string | null;
	name: string;
	body: string;
	createdAt: string;
}

export interface ChatMuteEntry {
	userId: string;
	name: string;
	image: string | null;
	expiresAt: string | null;
	createdAt: string;
}

export interface MyChatMute {
	expiresAt: string | null;
	untilEnd: boolean;
}
