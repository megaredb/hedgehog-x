import {
	DEFAULT_REACTION_EMOJIS,
	type BroadcastChatMuteEntry,
	type BroadcastChatRowMessage,
	type BroadcastGifPack,
	type BroadcastIllustration,
	type BroadcastPinnedMessage,
	type BroadcastProgramMoment,
	type BroadcastStickerPack,
	type ChatMessageTimingSegment,
	type MyBroadcastMute
} from '$lib/entities/broadcast';

/** Mock identities: the host owns the broadcast, the viewer is the current board user. */
export const HOST_ID = 'u-host';
export const VIEWER_ID = 'u-viewer';
export const VIEWER_NAME = 'Дарья';
export const BROADCAST_STARTED_AT = '2026-12-24T18:00:00+03:00';

export const SLOW_MODE_SECONDS = 10;
export const SLOW_WAIT_SECONDS = 7;

export const MENTION_PATTERN = /@(?:Марк|Аня|Илья|Дарья|Тролль)(?=\s|$|[.,!?;:])/gu;

export const ILLUSTRATIONS: BroadcastIllustration[] = [
	{
		id: 'illus-1',
		key: 'item-1:default:illus-1:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		imageUrl: '/img/mushoku_tensei.webp',
		caption: 'Рассвет над океаном',
		showAtSeconds: 12,
		programStartSeconds: 0,
		programTimeSeconds: 12,
		sortOrder: 0,
		isCover: true
	},
	{
		id: 'illus-2',
		key: 'item-1:default:illus-2:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		imageUrl: '/img/overlord.webp',
		caption: 'Старый маяк на скале',
		showAtSeconds: 75,
		programStartSeconds: 0,
		programTimeSeconds: 75,
		sortOrder: 1
	},
	{
		id: 'illus-3',
		key: 'item-1:default:illus-3:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		imageUrl: '/logo-full.webp',
		caption: 'Шторм у берега',
		showAtSeconds: 260,
		programStartSeconds: 0,
		programTimeSeconds: 260,
		sortOrder: 2
	},
	{
		id: 'illus-4',
		key: 'item-1:default:illus-4:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		imageUrl: '/screenshot-1920x1080.webp',
		caption: 'Тихая бухта',
		showAtSeconds: 480,
		programStartSeconds: 0,
		programTimeSeconds: 480,
		sortOrder: 3
	}
];

/** Spoilers: illustrations up to this program second are considered revealed. */
export const TIMING_REVEAL_LIMIT_SECONDS = 300;

export function isIllustrationRevealed(image: BroadcastIllustration): boolean {
	return image.programTimeSeconds <= TIMING_REVEAL_LIMIT_SECONDS;
}

export const MOMENTS: BroadcastProgramMoment[] = [
	{
		id: 'moment-1',
		key: 'item-1:default:moment-1:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		title: 'Встреча с маяком',
		showAtSeconds: 75,
		programStartSeconds: 0,
		programTimeSeconds: 75,
		illustrationId: 'illus-2',
		imageUrl: '/img/overlord.webp',
		blurhash: null,
		caption: 'Старый маяк на скале',
		sortOrder: 0
	},
	{
		id: 'moment-2',
		key: 'item-1:default:moment-2:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		title: 'Прощание с берегом',
		showAtSeconds: 480,
		programStartSeconds: 0,
		programTimeSeconds: 480,
		illustrationId: 'illus-4',
		imageUrl: '/screenshot-1920x1080.webp',
		blurhash: null,
		caption: 'Тихая бухта',
		sortOrder: 1
	},
	{
		id: 'moment-3',
		key: 'item-1:default:moment-3:0',
		itemId: 'item-1',
		itemIndex: 0,
		itemTitle: 'Глава 7. Тихий океан',
		volumeTitle: 'Том II. Северный ветер',
		bookTitle: 'Одинокий странник',
		chapterId: 'ch-7',
		versionId: 'default',
		title: 'Финал главы',
		showAtSeconds: 720,
		programStartSeconds: 0,
		programTimeSeconds: 720,
		illustrationId: null,
		imageUrl: null,
		blurhash: null,
		caption: null,
		sortOrder: 2
	}
];

export const MESSAGE_PLAIN: BroadcastChatRowMessage = {
	id: 'm-plain',
	userId: 'u-anya',
	name: 'Аня',
	avatar: null,
	body: 'Какой красивый закат сегодня…',
	createdAt: '2026-12-24T18:00:40+03:00',
	offsetSeconds: 40,
	subscription: 'active'
};

export const MESSAGE_HOST: BroadcastChatRowMessage = {
	id: 'm-1',
	userId: HOST_ID,
	name: 'Марк',
	role: 'admin',
	avatar: '/logo.webp',
	body: 'Добро пожаловать в эфир! Читаем главу 7 — «Тихий океан».',
	createdAt: '2026-12-24T18:00:14+03:00',
	offsetSeconds: 14,
	subscription: 'active',
	reactions: { '🔥': 4, '❤️': 2 },
	myReaction: '🔥'
};

export const MESSAGE_REPLY: BroadcastChatRowMessage = {
	id: 'm-2',
	userId: 'u-anya',
	name: 'Аня',
	avatar: null,
	body: 'Спасибо, что читаешь! ❤️',
	createdAt: '2026-12-24T18:01:05+03:00',
	offsetSeconds: 65,
	replyToId: 'm-1',
	replyToName: 'Марк',
	replyToBody: 'Добро пожаловать в эфир! Читаем главу 7 — «Тихий океан».',
	subscription: 'active',
	reactions: { '❤️': 3, '👍': 1 }
};

export const MESSAGE_ILLUSTRATION: BroadcastChatRowMessage = {
	id: 'm-3',
	userId: 'u-ilya',
	name: 'Илья',
	avatar: null,
	body: '@Аня, ты уже слушала эту главу? У меня мурашки от финала.',
	createdAt: '2026-12-24T18:02:10+03:00',
	offsetSeconds: 130,
	subscription: 'none',
	taggedIllustrationIds: ['illus-2'],
	reactions: { '👍': 2 }
};

export const MESSAGE_OWN: BroadcastChatRowMessage = {
	id: 'm-4',
	userId: VIEWER_ID,
	name: VIEWER_NAME,
	avatar: null,
	body: 'Сижу с наушниками, атмосфера невероятная 🔥',
	createdAt: '2026-12-24T18:03:22+03:00',
	offsetSeconds: 202,
	subscription: 'active',
	reactions: { '🔥': 2 }
};

export const MESSAGE_MUTED: BroadcastChatRowMessage = {
	id: 'm-5',
	userId: 'u-troll',
	name: 'Тролль',
	avatar: null,
	body: 'А когда будет следующая глава?',
	createdAt: '2026-12-24T18:04:30+03:00',
	offsetSeconds: 270,
	subscription: 'none'
};

export const MESSAGE_STICKER: BroadcastChatRowMessage = {
	id: 'm-6',
	userId: HOST_ID,
	name: 'Марк',
	role: 'admin',
	avatar: '/logo.webp',
	body: '',
	createdAt: '2026-12-24T18:05:10+03:00',
	offsetSeconds: 310,
	subscription: 'active',
	sticker: {
		id: 'sticker-1',
		mediaUrl: '/logo.webp',
		mediaType: 'webp',
		packTitle: 'Ёжики'
	},
	reactions: { '🔥': 5 }
};

export const MESSAGE_MOMENT: BroadcastChatRowMessage = {
	id: 'm-7',
	userId: 'u-anya',
	name: 'Аня',
	avatar: null,
	body: 'Отмечаю момент, к которому хочется вернуться.',
	createdAt: '2026-12-24T18:06:00+03:00',
	offsetSeconds: 360,
	editedAt: '2026-12-24T18:06:12+03:00',
	subscription: 'active',
	taggedMomentKeys: ['item-1:default:moment-1:0'],
	reactions: { '❤️': 1 }
};

export const MESSAGE_EMOJI: BroadcastChatRowMessage = {
	id: 'm-8',
	userId: 'u-ilya',
	name: 'Илья',
	avatar: null,
	body: '🔥🔥',
	createdAt: '2026-12-24T18:06:40+03:00',
	offsetSeconds: 400,
	subscription: 'none'
};

/** A link card with an OG image and a shared clip id for the bookmark row. */
export const MESSAGE_LINK: BroadcastChatRowMessage = {
	id: 'm-9',
	userId: 'u-anya',
	name: 'Аня',
	avatar: null,
	body: 'Ссылка на эфир: https://boosty.to/hedgehog',
	createdAt: '2026-12-24T18:07:20+03:00',
	offsetSeconds: 440,
	subscription: 'active',
	linkUrl: 'https://boosty.to/hedgehog',
	linkTitle: 'Boosty · HEDGEHOG.INC',
	linkDescription: 'Закрытые главы, трансляции и чат сообщества',
	linkImage: '/img/overlord.webp'
};

export const LIVE_MESSAGES: BroadcastChatRowMessage[] = [
	MESSAGE_HOST,
	MESSAGE_REPLY,
	MESSAGE_ILLUSTRATION,
	MESSAGE_OWN,
	MESSAGE_MUTED,
	MESSAGE_STICKER,
	MESSAGE_MOMENT,
	MESSAGE_EMOJI
];

export const REPLAY_MESSAGES: BroadcastChatRowMessage[] = [
	MESSAGE_HOST,
	MESSAGE_REPLY,
	MESSAGE_ILLUSTRATION,
	MESSAGE_MOMENT
];

export const PINNED_MESSAGE: BroadcastPinnedMessage = {
	id: 'm-1',
	userId: HOST_ID,
	name: 'Марк',
	body: 'Добро пожаловать в эфир! Читаем главу 7 — «Тихий океан».',
	createdAt: '2026-12-24T18:00:14+03:00'
};

export const MY_MUTE: MyBroadcastMute = {
	expiresAt: '2026-12-24T18:45:00+03:00',
	untilEnd: false
};

export const MY_MUTE_UNTIL_END: MyBroadcastMute = {
	expiresAt: null,
	untilEnd: true
};

export const MUTED_USERS: BroadcastChatMuteEntry[] = [
	{
		userId: 'u-troll',
		name: 'Тролль',
		image: null,
		expiresAt: '2026-12-24T18:30:00+03:00',
		createdAt: '2026-12-24T18:04:00+03:00'
	}
];

export const NO_MUTED_IDS: ReadonlySet<string> = new Set<string>();
export const MUTED_IDS: ReadonlySet<string> = new Set(['u-troll']);

export const REACTION_EMOJIS: string[] = DEFAULT_REACTION_EMOJIS.slice(0, 10);

export const REPLAY_SEGMENTS: ChatMessageTimingSegment[] = [
	{
		programStartSeconds: 0,
		programEndSeconds: 3600,
		audioStartSeconds: 0,
		audioEndSeconds: 3600,
		playbackRate: 1,
		item: { title: 'Глава 7. Тихий океан' }
	}
];

export const PARTICIPANTS = [
	{ id: HOST_ID, name: 'Марк', image: '/logo.webp', premium: true, role: 'admin' },
	{ id: 'u-anya', name: 'Аня', image: null, premium: true, role: 'user' },
	{ id: 'u-ilya', name: 'Илья', image: null, premium: false, role: 'user' },
	{ id: 'u-troll', name: 'Тролль', image: null, premium: false, role: 'user' }
];

export const MENTION_PARTICIPANTS = PARTICIPANTS.map(({ id, name, image, premium }) => ({
	id,
	name,
	image,
	premium
}));

export const RECENT_EMOJIS = ['😍', '🔥', '👋'];
export const RECENT_EMOJI_BODIES = ['Спасибо! 🔥', 'Как классно 😍', 'Привет 👋'];

export const STICKER_PACKS: BroadcastStickerPack[] = [
	{
		id: 'pack-1',
		title: 'Ёжики',
		coverStickerId: 'sticker-1',
		isActive: true,
		sortOrder: 0,
		source: 'manual',
		telegramSetName: null,
		telegramStickerType: null,
		importState: 'ready',
		importTotal: 2,
		importDone: 2,
		importError: null,
		lastSyncedAt: null,
		stickers: [
			{
				id: 'sticker-1',
				packId: 'pack-1',
				mediaUrl: '/logo.webp',
				mediaType: 'webp',
				emoji: '🦔',
				isActive: true,
				sortOrder: 0,
				sourceRemovedAt: null
			},
			{
				id: 'sticker-2',
				packId: 'pack-1',
				mediaUrl: '/img/overlord.webp',
				mediaType: 'webp',
				emoji: '👑',
				isActive: true,
				sortOrder: 1,
				sourceRemovedAt: null
			}
		]
	},
	{
		id: 'pack-2',
		title: 'Импорт из Telegram',
		coverStickerId: 'sticker-3',
		isActive: true,
		sortOrder: 1,
		source: 'telegram',
		telegramSetName: 'hedgehog_inc',
		telegramStickerType: 'regular',
		importState: 'ready',
		importTotal: 1,
		importDone: 1,
		importError: null,
		lastSyncedAt: '2026-12-24T17:00:00+03:00',
		stickers: [
			{
				id: 'sticker-3',
				packId: 'pack-2',
				mediaUrl: '/img/mushoku_tensei.webp',
				mediaType: 'webp',
				emoji: '📚',
				isActive: true,
				sortOrder: 0,
				sourceRemovedAt: null
			}
		]
	}
];

export const GIF_PACKS: BroadcastGifPack[] = [
	{
		id: 'gif-pack-1',
		title: 'Реакции',
		coverGifId: 'gif-1',
		isActive: true,
		sortOrder: 0,
		gifs: [
			{
				id: 'gif-1',
				packId: 'gif-pack-1',
				title: 'Ёжик в эфире',
				mediaUrl: '/video/mushoku_tensei.webm',
				isActive: true,
				sortOrder: 0
			}
		]
	}
];

export const BOOKMARKS = [
	{
		id: 'bm-1',
		chapterTitle: 'Глава 7. Тихий океан',
		chapterId: 'ch-7',
		versionId: 'default',
		broadcastItemId: 'item-1',
		programTimeSeconds: 135,
		timestampSeconds: 135,
		note: 'Маяк на рассвете — лучшая сцена'
	},
	{
		id: 'bm-2',
		chapterTitle: 'Глава 7. Тихий океан',
		chapterId: 'ch-7',
		versionId: 'default',
		broadcastItemId: 'item-1',
		programTimeSeconds: 420,
		timestampSeconds: 420,
		note: null
	},
	{
		id: 'bm-3',
		chapterTitle: 'Глава 8. Обратный путь',
		chapterId: 'ch-8',
		versionId: 'default',
		broadcastItemId: 'item-2',
		programTimeSeconds: 1020,
		timestampSeconds: 1020,
		note: 'Вернуться к разговору о доме'
	}
];

export function sharedClipFor(bookmark: { id: string }): { isPublic: boolean } | null {
	if (bookmark.id === 'bm-1') return { isPublic: true };
	if (bookmark.id === 'bm-2') return { isPublic: false };
	return null;
}

export const CHAT_LIST_HANDLERS = {
	onScroll: () => {},
	onScrollToMessage: () => {},
	onBookmarkClipId: (): string | null => null,
	isOwnSharedClip: () => false,
	onSaveSharedClip: () => {},
	onReact: () => {},
	onReply: () => {},
	onDelete: () => {},
	onDeleteMany: async () => true,
	onStartEditMessage: () => {},
	onPin: () => {},
	onPurgeUser: async () => true,
	onMuteUser: () => {},
	onUnmuteUser: () => {},
	onOpenImage: () => {},
	onLoadOlder: () => {}
};

export const MESSAGE_ROW_HANDLERS = {
	onScrollToMessage: CHAT_LIST_HANDLERS.onScrollToMessage,
	onBookmarkClipId: CHAT_LIST_HANDLERS.onBookmarkClipId,
	isOwnSharedClip: CHAT_LIST_HANDLERS.isOwnSharedClip,
	onSaveSharedClip: CHAT_LIST_HANDLERS.onSaveSharedClip,
	onReact: CHAT_LIST_HANDLERS.onReact,
	onReply: CHAT_LIST_HANDLERS.onReply,
	onDelete: CHAT_LIST_HANDLERS.onDelete,
	onStartEditMessage: CHAT_LIST_HANDLERS.onStartEditMessage,
	onPin: CHAT_LIST_HANDLERS.onPin,
	onPurgeUser: CHAT_LIST_HANDLERS.onPurgeUser,
	onMuteUser: CHAT_LIST_HANDLERS.onMuteUser,
	onUnmuteUser: CHAT_LIST_HANDLERS.onUnmuteUser,
	onOpenImage: CHAT_LIST_HANDLERS.onOpenImage
};

export const COMPOSER_HANDLERS = {
	onSend: (event: SubmitEvent) => {
		event.preventDefault();
	},
	onInput: () => {},
	onPasteLink: () => {},
	onKeydown: () => {},
	onSyncScroll: () => {},
	onOpenUserPicker: () => {},
	onOpenIllustrationPicker: () => {},
	onOpenMomentPicker: () => {},
	onOpenDonatePicker: () => {},
	onClearReply: () => {},
	onRemoveLink: () => {},
	onRemoveIllustration: () => {},
	onRemoveMoment: () => {},
	onOpenEmojiPicker: () => {},
	onCancelEdit: () => {}
};

export const ATTACHMENT_HANDLERS = {
	onClearReply: () => {},
	onRemoveLink: () => {},
	onRemoveIllustration: () => {},
	onRemoveMoment: () => {}
};
