import type { ComponentProps } from 'svelte';
import type BroadcastAccessGate from '$lib/features/broadcasts/ui/BroadcastAccessGate.svelte';
import type BroadcastCard from '$lib/features/broadcasts/ui/BroadcastCard.svelte';
import type {
	BroadcastListItemSnapshot,
	BroadcastPlaylistItem,
	BroadcastReplaySnapshot,
	BroadcastReplaySnapshotBroadcast,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast';
import type { ChatMuteEntry } from '$lib/entities/chat';
import type { BroadcastReplayOfflineUi } from '$lib/features/downloads';
import type { OfflineDownload } from '$lib/features/offline-db';
import { DEFAULT_SUPPORT_SETTINGS } from '$lib/shared/types';
import type { PickerBook, SiteSupportSettings } from '$lib/shared/types';

/** Board-only demo data for the real broadcast/replay widgets. No server state is touched. */
export type BroadcastCardData = ComponentProps<typeof BroadcastCard>['broadcast'];
export type AccessGateData = ComponentProps<typeof BroadcastAccessGate>['broadcast'];

const SNAPSHOTS: BroadcastListItemSnapshot[] = [
	{
		id: 'demo-item-1',
		position: 0,
		chapterId: 'demo-ch-1',
		versionId: 'default',
		title: 'Эхо в коридоре',
		chapterNumber: 1,
		volumeId: 'demo-vol-1',
		volumeTitle: 'Начало',
		bookId: 'demo-book-1',
		bookTitle: 'Хроники Тишины',
		durationSeconds: 1620
	},
	{
		id: 'demo-item-2',
		position: 1,
		chapterId: 'demo-ch-2',
		versionId: 'default',
		title: 'Тень за дверью',
		chapterNumber: 2,
		volumeId: 'demo-vol-1',
		volumeTitle: 'Начало',
		bookId: 'demo-book-1',
		bookTitle: 'Хроники Тишины',
		durationSeconds: 2100
	},
	{
		id: 'demo-item-3',
		position: 2,
		chapterId: 'demo-ch-3',
		versionId: 'default',
		title: 'Северный ветер',
		chapterNumber: 3,
		volumeId: 'demo-vol-1',
		volumeTitle: 'Начало',
		bookId: 'demo-book-1',
		bookTitle: 'Хроники Тишины',
		durationSeconds: 1800
	}
];

function playlistFor(broadcastId: string): BroadcastPlaylistItem[] {
	return SNAPSHOTS.map((snapshot) => ({
		...snapshot,
		broadcastId,
		audioUrl: `/audio/demo-${snapshot.position + 1}.mp3`,
		volumeCoverUrl: '/logo.webp',
		volumeDurationSeconds: 5520,
		createdAt: '2026-12-20T10:00:00.000Z'
	}));
}

export const livePlaylist = playlistFor('demo-live');
export const replayPlaylist = playlistFor('demo-replay');

export const replaySegments: BroadcastTimelineSegment[] = [
	{
		id: 'seg-replay-1',
		broadcastId: 'demo-replay',
		itemId: 'demo-item-1',
		programStartSeconds: 0,
		programEndSeconds: 1620,
		audioStartSeconds: 0,
		audioEndSeconds: 1620,
		playbackRate: 1,
		createdAt: '2026-12-20T16:00:00.000Z'
	},
	{
		id: 'seg-replay-2',
		broadcastId: 'demo-replay',
		itemId: 'demo-item-2',
		programStartSeconds: 1620,
		programEndSeconds: 2460,
		audioStartSeconds: 0,
		audioEndSeconds: 840,
		playbackRate: 1,
		createdAt: '2026-12-20T16:27:00.000Z'
	}
];

export const liveSegments: BroadcastTimelineSegment[] = [
	{
		id: 'seg-live-1',
		broadcastId: 'demo-live',
		itemId: 'demo-item-1',
		programStartSeconds: 0,
		programEndSeconds: null,
		audioStartSeconds: 0,
		audioEndSeconds: null,
		playbackRate: 1,
		createdAt: '2026-12-24T18:00:00.000Z'
	}
];

function card(overrides: Partial<BroadcastCardData> & Pick<BroadcastCardData, 'id' | 'title'>) {
	return {
		description: 'Читаем фрагмент, разбираем любимые моменты и отвечаем на вопросы слушателей.',
		coverUrl: null,
		scheduledStartAt: '2026-12-26T18:00:00.000Z',
		startedAt: null,
		endedAt: null,
		publishedAt: null,
		versionId: 'default',
		versionTitle: null,
		hostUserId: null,
		hostName: null,
		listeners: 128,
		durationSeconds: 5520,
		itemCount: SNAPSHOTS.length,
		itemsPreview: SNAPSHOTS.slice(0, 3),
		itemsHiddenCount: 0,
		currentItem: SNAPSHOTS[0],
		chapterTitle: 'Эхо в коридоре',
		volumeTitle: 'Начало',
		bookTitle: 'Хроники Тишины',
		...overrides
	} satisfies BroadcastCardData;
}

export const cardLive = card({
	id: 'demo-live',
	title: 'Ночной эфир: читаем «Эхо в коридоре»',
	listeners: 128,
	scheduledStartAt: '2026-12-24T18:00:00.000Z',
	startedAt: '2026-12-24T18:00:00.000Z',
	currentItem: SNAPSHOTS[0]
});

export const cardScheduled = card({
	id: 'demo-scheduled',
	title: 'Вечер вопросов и ответов по первой книге',
	description: 'Встречаемся в прямом эфире, чтобы обсудить главы и ответить на ваши вопросы.',
	scheduledStartAt: '2026-12-26T18:00:00.000Z',
	hostUserId: 'host-user',
	hostName: 'Анна Ковалёва',
	listeners: 48,
	currentItem: null,
	itemsPreview: SNAPSHOTS.slice(0, 2),
	itemCount: 3
});

export const cardReplay = card({
	id: 'demo-replay',
	title: 'Вечерний эфир: главы 1–3',
	startedAt: '2026-12-20T16:00:00.000Z',
	endedAt: '2026-12-20T17:32:00.000Z',
	publishedAt: '2026-12-21T09:00:00.000Z',
	versionId: 'alt',
	versionTitle: 'Тихий голос',
	currentItem: SNAPSHOTS[1],
	chapterTitle: 'Тень за дверью',
	durationSeconds: 5520
});

export const cardReplayCommunity = card({
	id: 'demo-community-replay',
	title: 'Субботние чтения: Северный ветер',
	description: 'Гостевая трансляция сообщества с обсуждением третьей главы.',
	scheduledStartAt: '2026-12-19T16:00:00.000Z',
	startedAt: '2026-12-19T16:00:00.000Z',
	endedAt: '2026-12-19T17:10:00.000Z',
	publishedAt: '2026-12-20T08:00:00.000Z',
	hostUserId: 'host-user',
	hostName: 'Анна Ковалёва',
	itemsPreview: SNAPSHOTS.slice(0, 2),
	itemCount: 2,
	chapterTitle: 'Тень за дверью',
	currentItem: SNAPSHOTS[1],
	durationSeconds: 3660
});

export const accessGateData: AccessGateData = {
	id: 'demo-replay',
	title: 'Вечерний эфир: главы 1–3',
	coverUrl: null,
	bookTitle: 'Хроники Тишины',
	volumeTitle: 'Начало',
	chapterTitle: 'Тень за дверью',
	hostName: null,
	durationSeconds: 5520,
	programDurationSeconds: 5520
};

export const participants = [
	{ id: 'host-user', name: 'Анна Ковалёва', image: null, premium: false, role: 'author' },
	{ id: 'listener-1', name: 'Игорь', image: null, premium: true, role: 'user' },
	{ id: 'listener-2', name: 'Мария', image: null, premium: false, role: 'user' },
	{ id: 'listener-3', name: 'Дмитрий', image: null, premium: true, role: 'user' }
];

export const mutedUsers: ChatMuteEntry[] = [
	{
		userId: 'listener-2',
		name: 'Мария',
		image: null,
		expiresAt: '2026-12-24T19:30:00.000Z',
		createdAt: '2026-12-24T19:10:00.000Z'
	}
];

export const demoLibrary: PickerBook[] = [
	{
		id: 'demo-book-1',
		title: 'Хроники Тишины',
		coverUrl: '/logo.webp',
		volumes: [
			{
				id: 'demo-vol-1',
				title: 'Начало',
				volumeNumber: 1,
				sortOrder: 1,
				displayLabel: 'Том 1',
				badgeLabel: null,
				coverUrl: '/logo.webp',
				chapters: SNAPSHOTS.map((snapshot) => ({
					id: snapshot.chapterId,
					title: snapshot.title,
					chapterNumber: snapshot.chapterNumber,
					durationSeconds: snapshot.durationSeconds,
					published: true,
					versions: [
						{
							versionId: 'default',
							title: 'Основная озвучка',
							label: 'Основная',
							durationSeconds: snapshot.durationSeconds
						},
						{
							versionId: 'alt',
							title: 'Тихий голос',
							label: 'Тихий голос',
							durationSeconds: snapshot.durationSeconds + 60
						}
					]
				}))
			}
		]
	}
];

export const editingBroadcast = {
	id: 'demo-edit',
	chapterId: 'demo-ch-1',
	title: 'Вечерний эфир: главы 1–3',
	description: 'Читаем первые три главы и отвечаем на вопросы в чате.',
	coverUrl: null,
	scheduledStartAt: '2026-12-26T18:00:00.000Z',
	versionId: 'default',
	items: SNAPSHOTS.map((snapshot) => ({
		chapterId: snapshot.chapterId,
		versionId: 'default',
		title: snapshot.title,
		chapterNumber: snapshot.chapterNumber,
		volumeTitle: snapshot.volumeTitle,
		bookTitle: snapshot.bookTitle,
		durationSeconds: snapshot.durationSeconds
	})),
	chatEnabled: true,
	saveRecording: true
};

export const formCoverOptions = [
	{ url: '/logo.webp', label: 'Логотип HEDGEHOG.INC' },
	{ url: '/img/overlord.webp', label: 'Обложка «Повелитель»' },
	{ url: '/img/mushoku_tensei.webp', label: 'Обложка «Маг»' }
];

export const broadcastSupport: SiteSupportSettings = {
	...DEFAULT_SUPPORT_SETTINGS,
	boostyEnabled: true,
	broadcastBoostyEnabled: true,
	broadcastCardsEnabled: true,
	cards: DEFAULT_SUPPORT_SETTINGS.cards.slice(0, 1),
	wallets: DEFAULT_SUPPORT_SETTINGS.wallets.slice(0, 1),
	telegramWalletEnabled: false,
	telegramWalletAddress: ''
};

export const emptySupport: SiteSupportSettings = {
	...broadcastSupport,
	boostyEnabled: false,
	boostyUrl: '',
	broadcastBoostyEnabled: false,
	broadcastCardsEnabled: false,
	cards: [],
	wallets: [],
	telegramWalletEnabled: false,
	telegramWalletAddress: ''
};

export const demoReplaySnapshot: BroadcastReplaySnapshot = (() => {
	const snapshotBroadcast: BroadcastReplaySnapshotBroadcast = {
		id: 'demo-replay',
		currentItemId: 'demo-item-2',
		programDurationSeconds: 5520,
		title: 'Вечерний эфир: главы 1–3',
		description: 'Читаем первые три главы и отвечаем на вопросы в чате.',
		coverUrl: null,
		coverBlurhash: null,
		volumeBlurhash: null,
		scheduledStartAt: '2026-12-20T15:00:00.000Z',
		startedAt: '2026-12-20T16:00:00.000Z',
		endedAt: '2026-12-20T17:32:00.000Z',
		saveRecording: true,
		publishAfterEnd: true,
		chatEnabled: true,
		autoStart: true,
		chatSlowModeSeconds: 0,
		pinnedMessageId: null,
		publishedAt: '2026-12-21T09:00:00.000Z',
		hostUserId: null,
		hostName: null,
		playbackPositionSeconds: null,
		playbackUpdatedAt: null,
		playbackPlaying: false,
		playbackRate: 1,
		activeIllustrationId: null,
		versionId: 'default',
		versionTitle: null,
		chapterId: 'demo-ch-2',
		chapterTitle: 'Тень за дверью',
		volumeTitle: 'Начало',
		bookTitle: 'Хроники Тишины',
		audioUrl: '/audio/demo-2.mp3',
		durationSeconds: 2100,
		volumeId: 'demo-vol-1',
		bookId: 'demo-book-1'
	};
	return {
		broadcastId: 'demo-replay',
		broadcast: snapshotBroadcast,
		items: replayPlaylist,
		segments: replaySegments,
		messages: [],
		pinnedMessage: null,
		revision: 'rev-7',
		savedAt: 1798122000000,
		url: '/broadcasts/demo-replay',
		audioFiles: replayPlaylist.map((item) => ({
			key: item.id,
			chapterId: item.chapterId,
			versionId: item.versionId,
			title: item.title,
			audioUrl: item.audioUrl,
			durationSeconds: item.durationSeconds
		})),
		chatTruncated: false
	};
})();

export type OfflineCase =
	'idle' | 'queued' | 'downloading' | 'downloaded' | 'stale' | 'busy' | 'error' | 'snapshot-only';

const TOTAL_BYTES = 268_435_456;

function replayDownload(overrides: Partial<OfflineDownload>): OfflineDownload {
	return {
		chapterId: 'broadcast-replay:demo-replay',
		kind: 'broadcast-replay',
		broadcastId: 'demo-replay',
		title: 'Вечерний эфир: главы 1–3',
		status: 'queued',
		totalBytes: TOTAL_BYTES,
		totalFiles: replayPlaylist.length,
		completedFiles: 0,
		progress: 0,
		...overrides
	};
}

const noop = () => {};

/** One real BroadcastReplayOfflinePanel input per board state. */
export function offlineFor(state: OfflineCase): BroadcastReplayOfflineUi {
	const base: BroadcastReplayOfflineUi = {
		snapshot: null,
		download: null,
		progress: { percentage: 0, downloadedBytes: 0, totalBytes: TOTAL_BYTES },
		error: '',
		busy: false,
		onDownload: noop,
		onUpdate: noop,
		onResume: noop,
		onCancel: noop,
		onDelete: noop
	};
	switch (state) {
		case 'idle':
			return base;
		case 'queued':
			return { ...base, download: replayDownload({ status: 'queued' }) };
		case 'downloading':
			return {
				...base,
				download: replayDownload({
					status: 'downloading',
					progress: 42,
					completedFiles: 1,
					downloadedBytes: Math.round(TOTAL_BYTES * 0.42)
				}),
				progress: {
					percentage: 42,
					downloadedBytes: Math.round(TOTAL_BYTES * 0.42),
					totalBytes: TOTAL_BYTES
				}
			};
		case 'downloaded':
		case 'busy':
			return {
				...base,
				snapshot: demoReplaySnapshot,
				download: replayDownload({
					status: 'downloaded',
					progress: 100,
					completedFiles: replayPlaylist.length,
					downloadedBytes: TOTAL_BYTES
				}),
				progress: { percentage: 100, downloadedBytes: TOTAL_BYTES, totalBytes: TOTAL_BYTES },
				busy: state === 'busy'
			};
		case 'stale':
			return {
				...base,
				snapshot: demoReplaySnapshot,
				download: replayDownload({
					status: 'downloaded',
					progress: 100,
					completedFiles: replayPlaylist.length,
					downloadedBytes: TOTAL_BYTES,
					stale: true
				}),
				progress: { percentage: 100, downloadedBytes: TOTAL_BYTES, totalBytes: TOTAL_BYTES }
			};
		case 'error':
			return {
				...base,
				download: replayDownload({
					status: 'error',
					progress: 42,
					completedFiles: 1,
					error: 'Соединение прервалось на 42%. Нажмите «Продолжить», чтобы докачать повтор.'
				}),
				progress: {
					percentage: 42,
					downloadedBytes: Math.round(TOTAL_BYTES * 0.42),
					totalBytes: TOTAL_BYTES
				}
			};
		case 'snapshot-only':
			return { ...base, snapshot: demoReplaySnapshot };
	}
}

export const listPageData = {
	broadcasts: [
		{
			...cardLive,
			kind: 'live' as const,
			scheduledStartAt: new Date(cardLive.scheduledStartAt),
			startedAt: new Date(cardLive.startedAt as string),
			endedAt: null,
			publishedAt: null
		},
		{
			...cardScheduled,
			kind: 'scheduled' as const,
			scheduledStartAt: new Date(cardScheduled.scheduledStartAt),
			startedAt: null,
			endedAt: null,
			publishedAt: null
		},
		{
			...cardReplay,
			kind: 'published' as const,
			scheduledStartAt: new Date(cardReplay.scheduledStartAt),
			startedAt: new Date(cardReplay.startedAt as string),
			endedAt: new Date(cardReplay.endedAt as string),
			publishedAt: new Date(cardReplay.publishedAt as string)
		}
	],
	currentUserId: 'host-user',
	canHost: true,
	subscriptionActive: true,
	isAuthenticated: true,
	searchQuery: ''
};
