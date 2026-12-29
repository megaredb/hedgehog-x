/* eslint-disable svelte/prefer-svelte-reactivity */
import { onMount, tick, untrack } from 'svelte';
import { browser } from '$app/environment';
import { page } from '$app/state';
import { formatDuration, formatLocalDateTime } from '$lib/shared/lib/utils';
import { strings } from '$lib/shared/constants';
import { nonNetworkErrorMessage } from '$lib/shared/lib/errors';
import { audioStore } from '$lib/features/audio-player';
import { htmlAudio, type Track } from '$lib/entities/audio';
import { useDownloads } from '$lib/features/downloads';
import { audioVersionKey, normalizeVersionId } from '$lib/entities/audio';
import { db } from '$lib/features/offline-db';
import type { OfflineHistoryEntry } from '$lib/features/offline-db';
import { useDexie } from '$lib/features/offline-db';
import { saveBroadcastChat } from '$lib/features/client';
import { forceOffline } from '$lib/features/client';
import {
	broadcastReplayDownloadKey,
	restoreBroadcastReplayMessages,
	restoreBroadcastReplayState,
	type BroadcastReplaySnapshot
} from '$lib/entities/broadcast';
import {
	cacheBroadcastReplayPageForOffline,
	fetchBroadcastReplaySnapshot
} from '$lib/features/downloads';
import type { BroadcastReplayOfflineUi } from '$lib/features/downloads';
import { bookmarkService, historyService } from '$lib/features/services';
import { shareBookmarkClip } from '$lib/features/services';
import { broadcastProgressSync } from '$lib/features/services';
import { replayResumeOffset } from '$lib/entities/broadcast';
import { resolveClipRangeForBookmark } from '$lib/entities/clip';
import {
	filterBookmarksForBroadcastItem,
	type BroadcastBookmarkItemScope
} from '$lib/entities/broadcast';
import {
	buildBroadcastProgressMarkers,
	getBroadcastBookmarkItemIds
} from '$lib/entities/broadcast';
import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
import {
	filterBroadcastIllustrationsForItem,
	isBroadcastIllustrationForCurrentItem,
	isBroadcastIllustrationRevealed,
	type BroadcastIllustration,
	type BroadcastIllustrationTimingContext
} from '$lib/entities/broadcast';
import type {
	BookmarkEditorTarget,
	BookmarkSavePayload
} from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
import {
	CRYPTO_NETWORK_COLORS,
	CRYPTO_NETWORK_LABELS,
	DEFAULT_SUPPORT_SETTINGS,
	type CryptoCoin,
	type SiteSupportSettings
} from '$lib/shared/types';
import type {
	BroadcastChatMessage,
	BroadcastChatMuteEntry,
	BroadcastPinnedMessage,
	BroadcastState,
	ChatSlowModeSeconds,
	MuteDurationMinutes,
	MyBroadcastMute
} from '$lib/entities/broadcast';
import {
	filterChatMessagesAtProgramTime,
	isChatMessageVisibleAtProgramTime,
	linkFromText,
	mentionMessageIds
} from '$lib/entities/broadcast';
import { isBroadcastChatReadOnly, isBroadcastChatWriteAction } from '$lib/entities/broadcast';
import {
	broadcastProgramTime,
	normalizeBroadcastPlaybackRate,
	resolveOfficialBroadcastPosition
} from '$lib/entities/broadcast';
import {
	broadcastReplayProgramTimeFromAudio,
	buildBroadcastReplayTimeline,
	readBroadcastReplayTrackMeta,
	replayTrackMetaForSegment,
	resolveBroadcastReplayGap,
	resolveBroadcastReplayPosition,
	resolveReplayStartProgramTime,
	type BroadcastReplaySegment,
	type BroadcastReplayTimeline
} from '$lib/entities/broadcast';
import {
	buildBroadcastLiveProgramBar,
	buildBroadcastReplayProgramBar,
	readBroadcastProgramBar,
	resolveBroadcastLiveProgramSeek,
	type BroadcastProgramBar
} from '$lib/entities/broadcast';
import type { BroadcastPageData } from '$lib/server/broadcasts-page';

export function useBroadcastPage(getData: () => BroadcastPageData) {
	const data = $derived(getData());
	type ChatMessage = BroadcastChatMessage<Date | string> & {
		reactions: Record<string, number>;
		myReaction: string | null;
		taggedIllustrationIds: string[];
		taggedMomentKeys: string[];
		editedAt: Date | string | null;
	};

	let broadcast = $state(untrack(() => getData().broadcast));
	let programImages = $state(untrack(() => getData().images));
	let broadcastMoments = $state(untrack(() => getData().moments ?? []));
	function applyProgramImages(incoming: unknown) {
		if (!Array.isArray(incoming)) return;
		const cover = data.images.find((image) => image.isCover);
		const rows = incoming as typeof programImages;
		programImages = cover ? [cover, ...rows.filter((image) => !image.isCover)] : rows;
	}

	const broadcastBookmarkChapterIds = $derived.by(() => {
		const ids = broadcast.items.map((item) => item.chapterId);
		return [...new Set(ids.length > 0 ? ids : [broadcast.chapterId])];
	});
	const broadcastBookmarksQuery = useDexie(
		() =>
			broadcastBookmarkChapterIds.length > 0
				? db.bookmarks.where('chapterId').anyOf(broadcastBookmarkChapterIds).toArray()
				: Promise.resolve([]),
		() => [],
		() => broadcastBookmarkChapterIds.join('|')
	);
	let liveHostBookmarks = $state(untrack(() => getData().hostBookmarks ?? []));
	let replayHostBookmarksByItem = $state<Record<string, BroadcastPageData['hostBookmarks']>>(
		untrack(() => getData().hostBookmarksByItem ?? {})
	);
	let showBroadcastBookmarks = $state(true);
	let bookmarksFetchedAt = 0;
	let sharedClips = $state<Record<string, { id: string; isPublic: boolean }>>({});
	let ownClipIds = $state<string[]>([]);
	let bookmarkStatus = $state<string | null>(null);
	let clipSaveStatus = $state<Record<string, string>>({});
	let bookmarkEditOpen = $state(false);
	let bookmarkEditTarget = $state<BookmarkEditorTarget | null>(null);
	let editingBookmarkId = $state<string | null>(null);
	let editingBookmarkItemId = $state<string | null>(null);
	let bookmarkBusy = $state(false);
	let kind = $state(untrack(() => getData().kind));

	// After a broadcast ends, close its audio player; the ended screen has no playback.
	$effect(() => {
		if (kind !== 'ended') return;
		if (audioStore.currentTrack?.broadcastId !== broadcast.id) return;
		void audioStore.removeBroadcast(broadcast.id);
	});
	let messages = $state<ChatMessage[]>(
		untrack(() => getData().messages as unknown as ChatMessage[])
	);
	let listeners = $state(untrack(() => getData().listeners ?? 0));
	type BroadcastParticipant = {
		id: string;
		name: string;
		image: string | null;
		premium: boolean;
		role?: string;
	};
	let participants = $state<BroadcastParticipant[]>(untrack(() => getData().participants ?? []));
	let mentionableUsers = $state<BroadcastParticipant[]>(
		untrack(() => getData().mentionableUsers ?? [])
	);
	const support = $derived<SiteSupportSettings>(
		(data.support as SiteSupportSettings | null) ?? DEFAULT_SUPPORT_SETTINGS
	);
	type SupportPayment = {
		qrValue: string;
		copyValue: string;
		copyLabel: string;
		title: string;
		hint: string;
		colorFrom: string;
		colorTo: string;
		colorMid?: string;
		colorEnd?: string;
		accent: string;
		flat?: boolean;
		light?: boolean;
		marqueeRepeat?: number;
		coins?: CryptoCoin[];
		centerLogo?: 'gram' | 'network';
		network?: import('$lib/shared/types').CryptoNetwork;
	};
	let supportModalOpen = $state(false);
	let supportPayment = $state<SupportPayment>({
		qrValue: '',
		copyValue: '',
		copyLabel: strings.broadcasts.qrCopyLabel,
		title: strings.broadcasts.qrTitle,
		hint: strings.broadcasts.qrHint,
		colorFrom: '#0b84ff',
		colorTo: '#087cf5',
		accent: '#55b7ff'
	});
	function openTelegramDonate() {
		if (!support.telegramWalletAddress) return;
		supportPayment = {
			qrValue: support.telegramWalletAddress,
			copyValue: support.telegramWalletAddress,
			copyLabel: strings.broadcasts.qrCopyAddressLabel,
			title: 'Telegram',
			hint: strings.broadcasts.qrAddressHint,
			colorFrom: '#0b84ff',
			colorMid: '#2d9cff',
			colorEnd: '#087cf5',
			colorTo: '#2d9cff',
			accent: '#55b7ff',
			marqueeRepeat: 2,
			centerLogo: 'gram'
		};
		supportModalOpen = true;
	}
	function openCryptoDonate(wallet: (typeof support.wallets)[number]) {
		const palette = CRYPTO_NETWORK_COLORS[wallet.network];
		supportPayment = {
			qrValue: wallet.address,
			copyValue: wallet.address,
			copyLabel: strings.broadcasts.qrCopyAddressLabel,
			title: CRYPTO_NETWORK_LABELS[wallet.network],
			hint: strings.broadcasts.qrWalletHint,
			colorFrom: wallet.colorFrom || palette.card,
			colorMid: wallet.colorMid || palette.card,
			colorTo: wallet.colorTo || palette.card,
			accent: palette.accent,
			flat: true,
			light: true,
			marqueeRepeat: 2,
			coins: wallet.coins,
			centerLogo: 'network',
			network: wallet.network
		};
		supportModalOpen = true;
	}

	let serverNow = $state(untrack(() => new Date(getData().serverNow).toISOString()));
	let clockSkew = $state(untrack(() => Date.now() - new Date(getData().serverNow).getTime()));
	let nowMs = $state(Date.now());
	let previousKind = untrack(() => kind);
	let autoStartRequested = false;
	let autoplayConsumed = false;
	let autoplayPriming = false;
	let autoplayWasMuted = false;
	let autoplayTimer: ReturnType<typeof setTimeout> | null = null;
	let chatText = $state('');
	let chatViewRevision = 0;
	let chatError = $state('');
	let showLinkHint = $state(false);
	let pendingLink = $state<string | null>(null);
	let attachMenuOpen = $state(false);
	let attachMenuEl = $state<HTMLDivElement | null>(null);
	let mentionMode = $state<'users' | 'illustrations' | 'moments' | 'donate' | 'emoji' | null>(null);
	let mentionQuery = $state('');
	let mentionActiveIndex = $state(0);
	let mentionSource = $state<'typing' | 'button' | null>(null);
	let mentionTags = $state<string[]>([]);
	let inputMirrorEl = $state<HTMLDivElement | null>(null);
	let selectedIllustrationIds = $state<string[]>([]);
	let pendingIllustrations = $state<BroadcastIllustration[]>([]);
	let selectedMomentKeys = $state<string[]>([]);
	let pendingMoments = $state<BroadcastProgramMoment[]>([]);
	function updateTabQuery(name: 'tab' | 'ltab', value: string) {
		if (typeof window === 'undefined') return;
		const url = new URL(page.url);
		url.searchParams.set(name, value);
		window.history.replaceState(window.history.state, '', url);
	}

	function closeChatOverlays() {
		attachMenuOpen = false;
		mentionMode = null;
		mentionSource = null;
		mentionQuery = '';
		selectedIllustrationIds = [];
		selectedMomentKeys = [];
	}

	function setMobileTab(tab: MobileTab) {
		closeChatOverlays();
		mobileTab = tab;
		updateTabQuery('tab', tab);
	}

	function setDesktopTab(tab: DesktopTab) {
		closeChatOverlays();
		desktopTab = tab;
		updateTabQuery('tab', tab);
	}

	function collapseChat() {
		isChatCollapsed = true;
		document.body.classList.add('broadcast-chat-collapsed');
		closeChatOverlays();
		if (mobileTab === 'chat') setMobileTab('overview');
	}

	function showChat() {
		isChatCollapsed = false;
		document.body.classList.remove('broadcast-chat-collapsed');
		if (typeof window !== 'undefined' && window.innerWidth < 1024) {
			setMobileTab('chat');
			setLandscapeTab('chat');
		}
	}

	function setLandscapeTab(tab: LandscapeTab) {
		closeChatOverlays();
		landscapeTab = tab;
		updateTabQuery('ltab', tab);
	}

	function openDonatePicker() {
		mentionMode = 'donate';
		mentionSource = 'button';
		mentionQuery = '';
		selectedIllustrationIds = [];
		attachMenuOpen = false;
	}

	let replyToMessage = $state<ChatMessage | null>(null);
	let editingMessageId = $state<string | null>(null);
	let pendingPreview = $state<{
		title: string | null;
		description: string | null;
		image: string | null;
	} | null>(null);
	let sending = $state(false);
	let timingIllustrations = $state(true);
	let chatByRecording = $state(false);
	let isLightboxOpen = $state(false);
	let customLightboxImage = $state<{
		src: string;
		alt: string;
		caption: string | null;
	} | null>(null);
	let pinnedMessage = $state<BroadcastPinnedMessage | null>(
		untrack(() => getData().pinnedMessage ?? null)
	);
	let myMute = $state<MyBroadcastMute | null>(untrack(() => getData().myMute ?? null));
	let mutedUsers = $state<BroadcastChatMuteEntry[]>(untrack(() => getData().mutedUsers ?? []));
	const mutedUserIds = $derived(new Set(mutedUsers.map((entry) => entry.userId)));
	let slowModeWaitSeconds = $state(0);
	let purgeTarget = $state<{ userId: string; name: string } | null>(null);
	let purging = $state(false);
	type MobileTab = 'overview' | 'illustrations' | 'chat' | 'program' | 'info' | 'bookmarks';
	type LandscapeTab = 'chat' | 'program' | 'illustrations' | 'info' | 'bookmarks';
	const MOBILE_TABS: MobileTab[] = [
		'overview',
		'illustrations',
		'chat',
		'program',
		'info',
		'bookmarks'
	];
	const LANDSCAPE_TABS: LandscapeTab[] = ['chat', 'program', 'illustrations', 'info', 'bookmarks'];
	function normalizeMobileTab(value: string | null): MobileTab {
		return MOBILE_TABS.includes(value as MobileTab) ? (value as MobileTab) : 'overview';
	}
	function normalizeLandscapeTab(value: string | null): LandscapeTab {
		return LANDSCAPE_TABS.includes(value as LandscapeTab) ? (value as LandscapeTab) : 'chat';
	}
	function normalizeDesktopTab(value: string | null): DesktopTab {
		return value === 'program' || value === 'info' || value === 'bookmarks' ? value : 'chat';
	}
	const initialMobileTab = untrack(() => page.url.searchParams.get('tab'));
	const initialLandscapeTab = untrack(() => page.url.searchParams.get('ltab'));
	const initialIsHost = untrack(() => Boolean(getData().isHost));
	type DesktopTab = 'chat' | 'program' | 'info' | 'bookmarks';
	let desktopTab = $state<DesktopTab>(
		initialMobileTab === 'bookmarks' && !initialIsHost
			? 'chat'
			: normalizeDesktopTab(initialMobileTab)
	);
	let mobileTab = $state<MobileTab>(normalizeMobileTab(initialMobileTab));
	let landscapeTab = $state<LandscapeTab>(
		initialLandscapeTab
			? normalizeLandscapeTab(initialLandscapeTab)
			: LANDSCAPE_TABS.includes(initialMobileTab as LandscapeTab)
				? (initialMobileTab as LandscapeTab)
				: 'chat'
	);
	let isExpanded = $state(false);
	const hasPlayer = $derived(audioStore.queue.length > 0);
	let isChatCollapsed = $state(false);
	let messagesEl = $state<HTMLDivElement | null>(null);
	let chatInputEl = $state<HTMLTextAreaElement | null>(null);
	let hasMoreMessages = $state(untrack(() => getData().hasMoreMessages ?? false));
	let loadingOlder = $state(false);
	let highlightedMessageId = $state<string | null>(null);
	let chatNotice = $state('');
	let chatNoticeTimer: ReturnType<typeof setTimeout> | null = null;
	let savedChatForDownload = false;
	let offlineReplayActive = $state(false);
	let replayOfflineError = $state('');
	let replayOfflineBusy = $state(false);
	const downloads = useDownloads();
	const downloadKey = $derived(
		audioVersionKey(broadcast.chapterId, broadcast.versionId || 'default')
	);
	const replaySnapshotQuery = useDexie(
		() => db.broadcastReplays.get(broadcast.id),
		() => undefined,
		() => broadcast.id
	);
	const replaySnapshot = $derived(replaySnapshotQuery.data ?? null);
	const replayDownload = $derived(
		downloads.replayDownloads.find((item) => item.broadcastId === broadcast.id) ?? null
	);
	const replayDownloadProgress = $derived(
		replayDownload
			? downloads.getProgress(replayDownload.chapterId)
			: { percentage: 0, downloadedBytes: 0, totalBytes: 0 }
	);

	const mentionableCandidates = $derived.by(() => {
		const byId = new Map<string, BroadcastParticipant>();
		for (const participant of [...participants, ...mentionableUsers]) {
			if (!byId.has(participant.id)) byId.set(participant.id, participant);
		}
		for (const message of messages) {
			if (!message.userId || byId.has(message.userId)) continue;
			byId.set(message.userId, {
				id: message.userId,
				name: message.name,
				image: message.avatar ?? null,
				premium: false,
				role: message.role
			});
		}
		return [...byId.values()];
	});
	const currentUserName = $derived(data.user?.displayName ?? data.user?.name ?? null);
	const filteredParticipants = $derived(
		mentionableCandidates.filter(
			(participant) =>
				participant.id !== (data.user?.id ?? null) &&
				participant.name.toLowerCase().includes(mentionQuery.trim().toLowerCase())
		)
	);
	const knownMentionNames = $derived([
		...new Set(
			[
				...mentionableCandidates
					.filter((participant) => participant.id !== (data.user?.id ?? null))
					.map((participant) => participant.name),
				...mentionTags,
				...messages
					.filter((message) => message.userId !== (data.user?.id ?? null))
					.map((message) => message.name)
			].filter((name): name is string => Boolean(name))
		)
	]);
	const mentionPattern = $derived.by(() => {
		const escaped = knownMentionNames
			.filter(Boolean)
			.sort((a, b) => b.length - a.length)
			.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
		if (!escaped.length) return null;
		return new RegExp(`@(?:${escaped.join('|')})(?=\\s|$|[.,!?;:])`, 'gu');
	});

	function syncInputScroll() {
		if (chatInputEl && inputMirrorEl) inputMirrorEl.scrollTop = chatInputEl.scrollTop;
	}

	function insertChatEmoji(emoji: string) {
		const el = chatInputEl;
		const start = el?.selectionStart ?? chatText.length;
		const end = el?.selectionEnd ?? start;
		chatText = chatText.slice(0, start) + emoji + chatText.slice(end);
		handleChatInput();
		void tick().then(() => {
			el?.focus();
			const cursor = start + emoji.length;
			setSelectionRange(el, cursor, cursor);
		});
	}

	function setSelectionRange(el: HTMLTextAreaElement | null, start: number, end: number) {
		el?.setSelectionRange(start, end);
	}

	function computeLiveOffset(state: BroadcastState, skewMs: number, atMs: number): number {
		if (state.playbackPositionSeconds != null && state.playbackUpdatedAt) {
			const base = Math.max(0, state.playbackPositionSeconds);
			const rate = normalizeBroadcastPlaybackRate(state.playbackRate);
			const elapsed = state.playbackPlaying
				? Math.max(0, (atMs - skewMs - new Date(state.playbackUpdatedAt).getTime()) / 1000) * rate
				: 0;
			return Math.max(0, Math.min(base + elapsed, state.durationSeconds));
		}
		if (!state.startedAt) return 0;
		if (!state.hostUserId && state.items.length > 0) {
			const programSeconds = broadcastProgramTime(state.startedAt, atMs - skewMs) ?? 0;
			const position = resolveOfficialBroadcastPosition(state.items, programSeconds);
			return position ? position.audioPositionSeconds : state.durationSeconds;
		}
		const rate = state.hostUserId ? normalizeBroadcastPlaybackRate(state.playbackRate) : 1;
		const expected = ((atMs - skewMs - new Date(state.startedAt).getTime()) / 1000) * rate;
		return Math.max(0, Math.min(expected, state.durationSeconds));
	}

	const currentTime = $derived(audioStore.currentTime);
	const isCurrentBroadcast = $derived(audioStore.currentTrack?.broadcastId === broadcast.id);
	const liveOffset = $derived.by(() => {
		void currentTime;
		void serverNow;
		return computeLiveOffset(broadcast, clockSkew, Date.now());
	});
	const CHAT_EARLY_OPEN_MS = 60 * 60 * 1000;
	const timeUntilStart = $derived.by(() => {
		void nowMs;
		const startsAt = new Date(broadcast.scheduledStartAt).getTime();
		return Math.max(0, startsAt - (nowMs - clockSkew));
	});
	const replayChatOpen = $derived(
		Boolean(broadcast.endedAt && broadcast.publishedAt && broadcast.saveRecording)
	);
	const chatOpen = $derived(
		broadcast.chatEnabled &&
			(kind === 'live' ||
				(kind === 'scheduled' && timeUntilStart <= CHAT_EARLY_OPEN_MS) ||
				(kind === 'published' && (data.canWatch || offlineReplayActive) && replayChatOpen))
	);
	const scheduledAtLabel = $derived(
		formatLocalDateTime(broadcast.scheduledStartAt, {
			style: 'long',
			timeZone: browser ? undefined : 'Europe/Moscow'
		})
	);
	const countdownLabel = $derived(formatCountdown(timeUntilStart));
	const isHost = $derived(Boolean(data.isHost));
	const canManage = $derived(Boolean(data.canManage));
	const isHostController = $derived(isHost || (canManage && Boolean(broadcast.hostUserId)));
	const replayTimeline = $derived(buildBroadcastReplayTimeline(broadcast));
	const replayStartProgramTime = $derived(
		resolveReplayStartProgramTime(
			data.savedProgress,
			replayTimeline.programDurationSeconds,
			Number(page.url.searchParams.get('t') ?? 0)
		)
	);
	let replayCompleted = $state(false);
	let previewProgramTime = $state<number | null>(null);
	let pendingProgramSeekFrom: number | null = null;
	const hostItemResumePositions = new Map<string, number>();
	const currentReplayTrackMeta = $derived(
		kind === 'published' && isCurrentBroadcast && !audioStore.currentTrack?.broadcastLive
			? readBroadcastReplayTrackMeta(audioStore.currentTrack)
			: null
	);
	const pageTimelineTime = $derived.by(() => {
		if (previewProgramTime !== null && kind === 'published') return previewProgramTime;
		if (kind === 'live') {
			return isHost && isCurrentBroadcast && !audioStore.isLoading ? currentTime : liveOffset;
		}
		if (kind === 'published') {
			if (replayCompleted) return replayTimeline.programDurationSeconds;
			const replayGap = audioStore.replayGap;
			if (replayGap && replayGap.broadcastId === broadcast.id) {
				return Math.max(0, replayGap.programEndSeconds - replayGap.remainingSeconds);
			}
			if (isCurrentBroadcast && !audioStore.currentTrack?.broadcastLive) {
				if (currentReplayTrackMeta) {
					return broadcastReplayProgramTimeFromAudio(currentReplayTrackMeta, currentTime);
				}
				return Math.max(0, Math.min(currentTime, replayTimeline.programDurationSeconds));
			}
			return resolveBroadcastReplayPosition(replayTimeline, replayStartProgramTime)
				.programTimeSeconds;
		}
		if (isCurrentBroadcast) return currentTime;
		const requested = Number(page.url.searchParams.get('t') ?? 0);
		return Number.isFinite(requested) && requested > 0 ? requested : 0;
	});
	const currentProgramItemId = $derived.by(() => {
		if (kind !== 'published') return broadcast.currentItemId;
		if (replayCompleted) {
			return replayTimeline.segments.at(-1)?.itemId ?? broadcast.currentItemId;
		}
		if (previewProgramTime === null && currentReplayTrackMeta) {
			const segment = replayTimeline.segments.find(
				(candidate) => candidate.id === currentReplayTrackMeta.segmentId
			);
			if (segment) return segment.itemId;
		}
		const resolution = resolveBroadcastReplayPosition(replayTimeline, pageTimelineTime);
		if (resolution.status === 'segment') return resolution.segment.itemId;
		return replayTimeline.segments.at(-1)?.itemId ?? broadcast.currentItemId;
	});
	const currentBookmarkScope = $derived.by<BroadcastBookmarkItemScope>(() => {
		const item =
			broadcast.items.find((candidate) => candidate.id === currentProgramItemId) ??
			broadcast.items.find((candidate) => candidate.id === broadcast.currentItemId) ??
			null;
		return {
			itemId: currentProgramItemId ?? item?.id ?? null,
			chapterId: item?.chapterId ?? broadcast.chapterId,
			versionId: normalizeVersionId(item?.versionId ?? broadcast.versionId)
		};
	});
	const allHostBookmarks = $derived.by(() => {
		const serverRows = Object.values(replayHostBookmarksByItem).flat();
		const localRows = (broadcastBookmarksQuery.data ?? []).filter(
			(row) => row.broadcastId === broadcast.id
		);
		if (localRows.length === 0) return serverRows;
		const localIds = new Set(localRows.map((row) => row.id));
		return [...localRows, ...serverRows.filter((row) => !localIds.has(row.id))];
	});
	const markerBar = $derived.by<BroadcastProgramBar | null>(() => {
		if (kind === 'live') return buildBroadcastLiveProgramBar(broadcast);
		if (kind === 'published') return buildBroadcastReplayProgramBar(replayTimeline, broadcast.id);
		return null;
	});
	const broadcastProgressMarkers = $derived.by(() => {
		if (!markerBar) return [];
		return buildBroadcastProgressMarkers({
			bar: markerBar,
			items: broadcast.items,
			moments: broadcastMoments,
			bookmarks: allHostBookmarks
		});
	});
	const canZoom = $derived(isCurrentBroadcast && audioStore.isPlaying);
	const displayedBookmarks = $derived.by(() => {
		const itemById = new Map(broadcast.items.map((item) => [item.id, item]));
		const earliestProgramTime = new Map<string, number>();
		for (const marker of broadcastProgressMarkers) {
			if (marker.kind !== 'bookmark') continue;
			const previous = earliestProgramTime.get(marker.sourceId);
			if (previous === undefined || marker.programTimeSeconds < previous) {
				earliestProgramTime.set(marker.sourceId, marker.programTimeSeconds);
			}
		}
		const uniqueRows = [...new Map(allHostBookmarks.map((row) => [row.id, row])).values()];
		return uniqueRows
			.map((bookmark) => {
				const item = getBroadcastBookmarkItemIds(bookmark, broadcast.items)
					.map((itemId) => itemById.get(itemId))
					.find(Boolean);
				if (!item) return null;
				return {
					...bookmark,
					broadcastItemId: bookmark.broadcastItemId ?? item.id,
					chapterId: bookmark.chapterId || item.chapterId,
					versionId: bookmark.versionId ?? item.versionId,
					chapterTitle: item.title,
					programTimeSeconds: earliestProgramTime.get(bookmark.id) ?? null
				};
			})
			.filter((bookmark): bookmark is NonNullable<typeof bookmark> => bookmark !== null)
			.sort(
				(a, b) =>
					(a.programTimeSeconds ?? Number.POSITIVE_INFINITY) -
						(b.programTimeSeconds ?? Number.POSITIVE_INFINITY) ||
					a.timestampSeconds - b.timestampSeconds
			);
	});

	$effect(() => {
		const visible = isHost ? showBroadcastBookmarks : true;
		if (isCurrentBroadcast && audioStore.currentTrack?.broadcastBookmarksVisible !== visible) {
			audioStore.updateTrackMetadata({ broadcastBookmarksVisible: visible });
		}
	});
	$effect(() => {
		if (!isCurrentBroadcast) return;
		const trackFlag = audioStore.currentTrack?.broadcastSpoilersHidden;
		if (typeof trackFlag === 'boolean' && trackFlag !== untrack(() => timingIllustrations)) {
			timingIllustrations = trackFlag;
			if (trackFlag) selectedImageId = null;
		}
	});
	const illustrationTimingContext = $derived.by<BroadcastIllustrationTimingContext>(() => {
		const currentItem =
			broadcast.items.find((item) => item.id === currentProgramItemId) ??
			broadcast.items.find((item) => item.id === broadcast.currentItemId) ??
			null;
		return {
			kind,
			currentItemId: currentProgramItemId,
			currentChapterId: currentItem?.chapterId ?? broadcast.chapterId,
			currentVersionId: normalizeVersionId(currentItem?.versionId ?? broadcast.versionId),
			localTimeSeconds: Math.max(0, pageTimelineTime),
			programTimeSeconds: pageTimelineTime,
			items: broadcast.items,
			replayTimeline: kind === 'published' ? replayTimeline : null
		};
	});
	const forcedImage = $derived.by(() => {
		const id = broadcast.activeIllustrationId;
		if (!id) return null;
		const matches = programImages.filter((image) => image.id === id);
		return (
			matches.find(
				(image) =>
					!image.isCover && isBroadcastIllustrationForCurrentItem(image, illustrationTimingContext)
			) ??
			matches[0] ??
			null
		);
	});

	let listenerWasPlaying = false;
	$effect(() => {
		const playing = audioStore.isPlaying;
		if (playing && !listenerWasPlaying && !isHost && kind === 'live' && isCurrentBroadcast) {
			audioStore.seek(liveOffset, false);
		}
		listenerWasPlaying = playing;
	});
	const currentImage = $derived.by(() => {
		if (!timingIllustrations) return null;
		return (
			programImages
				.filter(
					(image) =>
						isBroadcastIllustrationForCurrentItem(image, illustrationTimingContext) &&
						isBroadcastIllustrationRevealed(image, illustrationTimingContext)
				)
				.sort((a, b) => a.showAtSeconds - b.showAtSeconds)
				.at(-1) ?? null
		);
	});
	const visibleMessages = $derived(
		kind !== 'published' || !chatByRecording
			? messages
			: filterChatMessagesAtProgramTime(messages, broadcast.startedAt, pageTimelineTime)
	);
	const mentionIdsForMe = $derived(mentionMessageIds(visibleMessages, currentUserName));
	let mentionReadIds = $state<string[]>([]);
	const mentionUnreadIds = $derived(mentionIdsForMe.filter((id) => !mentionReadIds.includes(id)));
	const mentionUnreadCount = $derived(mentionUnreadIds.length);
	const mentionReadStorageKey = $derived(
		data.user?.id && broadcast.id
			? 'hedgehog:broadcast-chat-mentions-read:' + data.user.id + ':' + broadcast.id
			: null
	);
	let mentionReadStorageLoaded = '';

	$effect(() => {
		const key = mentionReadStorageKey;
		if (typeof localStorage === 'undefined' || !key || mentionReadStorageLoaded === key) return;
		mentionReadStorageLoaded = key;
		try {
			const raw = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown;
			mentionReadIds = Array.isArray(raw)
				? raw.filter((id): id is string => typeof id === 'string').slice(-500)
				: [];
		} catch {
			mentionReadIds = [];
		}
	});

	$effect(() => {
		if (
			typeof localStorage === 'undefined' ||
			!mentionReadStorageKey ||
			mentionReadStorageLoaded !== mentionReadStorageKey
		)
			return;
		try {
			localStorage.setItem(mentionReadStorageKey, JSON.stringify(mentionReadIds.slice(-500)));
		} catch {
			// Storage can be unavailable; unread state remains in memory.
		}
	});

	function markMentionRead(messageId: string | null) {
		if (!messageId || mentionReadIds.includes(messageId) || !mentionIdsForMe.includes(messageId))
			return;
		mentionReadIds = [...mentionReadIds, messageId].slice(-500);
	}

	const visiblePinnedMessage = $derived.by(() => {
		if (!pinnedMessage) return null;
		if (kind !== 'published' || !chatByRecording) return pinnedMessage;
		return isChatMessageVisibleAtProgramTime(pinnedMessage, broadcast.startedAt, pageTimelineTime)
			? pinnedMessage
			: null;
	});
	let selectedImageId = $state<string | null>(null);
	function illustrationUiKey(image: BroadcastIllustration): string {
		return image.key || image.id;
	}
	const previewImage = $derived.by(() => {
		if (selectedImageId) {
			return (
				programImages.find((image) => illustrationUiKey(image) === selectedImageId) ?? currentImage
			);
		}
		return currentImage ?? programImages[0] ?? null;
	});
	const lightboxMedia = $derived(
		customLightboxImage ??
			(previewImage
				? {
						src: previewImage.imageUrl,
						alt: previewImage.caption ?? broadcast.title,
						caption: previewImage.isCover
							? (previewImage.caption ?? broadcast.title)
							: [
									previewImage.caption,
									[
										previewImage.volumeTitle ? `Том «${previewImage.volumeTitle}»` : '',
										previewImage.itemTitle
									]
										.filter(Boolean)
										.join(' · '),
									`${formatDuration(previewImage.programTimeSeconds)} в эфире · ${formatDuration(previewImage.showAtSeconds)} в главе`
								]
									.filter(Boolean)
									.join(' · ')
					}
				: null)
	);

	function openPreviewLightbox() {
		customLightboxImage = null;
		isLightboxOpen = true;
	}

	function openChatImageLightbox(media: { src: string; alt: string; caption: string | null }) {
		customLightboxImage = media;
		isLightboxOpen = true;
	}

	function isIllustrationRevealed(image: BroadcastIllustration) {
		return (
			!timingIllustrations || isBroadcastIllustrationRevealed(image, illustrationTimingContext)
		);
	}

	function selectImage(id: string) {
		selectedImageId = id;
	}

	let lastNewestMessageId: string | null = null;
	$effect(() => {
		const newestId = visibleMessages.at(-1)?.id ?? null;
		if (!messagesEl || newestId === lastNewestMessageId) return;
		lastNewestMessageId = newestId;
		requestAnimationFrame(() => {
			if (messagesEl) messagesEl.scrollTop = 0;
		});
	});

	$effect(() => {
		if (
			kind !== 'published' ||
			savedChatForDownload ||
			replayDownload ||
			!downloads.isDownloaded(downloadKey) ||
			messages.length === 0
		)
			return;
		savedChatForDownload = true;
		void saveBroadcastChat({
			broadcastId: broadcast.id,
			chapterId: broadcast.chapterId,
			title: broadcast.title,
			bookTitle: broadcast.bookTitle,
			volumeTitle: broadcast.volumeTitle,
			coverUrl: broadcast.coverUrl,
			href: '/broadcasts/' + broadcast.id,
			messages
		});
	});

	function applyOfflineReplaySnapshot(snapshot: BroadcastReplaySnapshot) {
		broadcast = restoreBroadcastReplayState(snapshot);
		kind = 'published';
		messages = restoreBroadcastReplayMessages(snapshot).map((message) => ({
			...message,
			reactions: { ...(message.reactions ?? {}) },
			myReaction: message.myReaction ?? null,
			taggedIllustrationIds: message.taggedIllustrationIds ?? [],
			taggedMomentKeys: message.taggedMomentKeys ?? [],
			editedAt: message.editedAt ?? null
		})) as unknown as ChatMessage[];
		pinnedMessage = snapshot.pinnedMessage ?? null;
		hasMoreMessages = false;
		replayCompleted = false;
		offlineReplayActive = true;
		savedChatForDownload = true;
	}

	function isOfflineLike(): boolean {
		return typeof navigator !== 'undefined' && (!navigator.onLine || forceOffline.enabled);
	}

	async function activateOfflineReplaySnapshotIfNeeded(force = false) {
		if (kind !== 'published' || (!force && !isOfflineLike())) return;
		const broadcastId = broadcast.id;
		try {
			const [snapshot, download] = await Promise.all([
				db.broadcastReplays.get(broadcastId),
				db.downloads.get(broadcastReplayDownloadKey(broadcastId))
			]);
			if (broadcast.id !== broadcastId || kind !== 'published') return;
			if (!snapshot) return;
			if (download?.kind === 'broadcast-replay' && download.status !== 'downloaded') return;
			applyOfflineReplaySnapshot(snapshot);
		} catch {
			// Keep the currently rendered state; the snapshot is best-effort.
		}
	}

	async function prepareReplayOffline() {
		if (kind !== 'published' || replayOfflineBusy) return;
		replayOfflineBusy = true;
		replayOfflineError = '';
		try {
			const snapshot = await fetchBroadcastReplaySnapshot(broadcast.id);
			await downloads.enqueueBroadcastReplayDownload(snapshot);
			await cacheBroadcastReplayPageForOffline(broadcast.id);
		} catch (err) {
			replayOfflineError = nonNetworkErrorMessage(
				err,
				strings.broadcasts.replayOfflineDownloadFailed
			);
		} finally {
			replayOfflineBusy = false;
		}
	}

	async function downloadReplayOffline() {
		await prepareReplayOffline();
	}

	async function updateReplayOffline() {
		await prepareReplayOffline();
	}

	async function resumeReplayOffline() {
		replayOfflineError = '';
		try {
			await downloads.retryBroadcastReplayDownload(broadcast.id);
		} catch (err) {
			replayOfflineError = nonNetworkErrorMessage(
				err,
				strings.broadcasts.replayOfflineResumeFailed
			);
		}
	}

	async function cancelReplayOffline() {
		replayOfflineError = '';
		try {
			await downloads.cancelBroadcastReplayDownload(broadcast.id);
		} catch (err) {
			replayOfflineError = nonNetworkErrorMessage(
				err,
				strings.broadcasts.replayOfflineResumeFailed
			);
		}
	}

	async function deleteReplayOffline() {
		if (replayOfflineBusy) return;
		replayOfflineBusy = true;
		try {
			await downloads.deleteBroadcastReplayDownload(broadcast.id);
			replayOfflineError = '';
			offlineReplayActive = false;
		} catch (err) {
			replayOfflineError = nonNetworkErrorMessage(
				err,
				strings.broadcasts.replayOfflineDeleteFailed
			);
		} finally {
			replayOfflineBusy = false;
		}
	}

	const replayOffline: BroadcastReplayOfflineUi = $derived({
		snapshot: replaySnapshot,
		download: replayDownload,
		progress: replayDownloadProgress,
		error: replayOfflineError,
		busy: replayOfflineBusy,
		onDownload: downloadReplayOffline,
		onUpdate: updateReplayOffline,
		onResume: resumeReplayOffline,
		onCancel: cancelReplayOffline,
		onDelete: deleteReplayOffline
	});

	$effect(() => {
		const targetHost = isHost;
		const liveKind = kind;
		const pos = broadcast.playbackPositionSeconds;
		const updatedAt = broadcast.playbackUpdatedAt;
		const playing = broadcast.playbackPlaying;
		if (!isCurrentBroadcast) return;
		const track = untrack(() => audioStore.currentTrack);
		if (!track) return;
		const patch: {
			broadcastHost?: boolean;
			broadcastPlaybackPosition?: number | null;
			broadcastPlaybackUpdatedAt?: number | null;
			broadcastPlaybackPlaying?: boolean;
			broadcastPlaybackRate?: number;
			broadcastProgramBar?: BroadcastProgramBar;
		} = {};
		if (track.broadcastHost !== targetHost) {
			patch.broadcastHost = targetHost;
		}
		if (liveKind === 'live') {
			const nextRate = normalizeBroadcastPlaybackRate(broadcast.playbackRate);
			const nextPos = pos != null && Number.isFinite(pos) ? pos : null;
			const parsedUpdatedAt = updatedAt ? new Date(updatedAt).getTime() : null;
			const nextUpdatedAt =
				parsedUpdatedAt != null && Number.isFinite(parsedUpdatedAt) ? parsedUpdatedAt : null;
			const nextPlaying = Boolean(playing);
			if ((track.broadcastPlaybackPosition ?? null) !== nextPos) {
				patch.broadcastPlaybackPosition = nextPos;
			}
			if ((track.broadcastPlaybackUpdatedAt ?? null) !== nextUpdatedAt) {
				patch.broadcastPlaybackUpdatedAt = nextUpdatedAt;
			}
			if (Boolean(track.broadcastPlaybackPlaying) !== nextPlaying) {
				patch.broadcastPlaybackPlaying = nextPlaying;
			}
			if (Number(track.broadcastPlaybackRate) !== nextRate) {
				patch.broadcastPlaybackRate = nextRate;
			}
			const nextBar = buildBroadcastLiveProgramBar(broadcast, {
				canSeek: isHostController && Boolean(broadcast.hostUserId)
			});
			const currentBar = readBroadcastProgramBar(track);
			if (
				!currentBar ||
				currentBar.broadcastId !== nextBar.broadcastId ||
				currentBar.canSeek !== nextBar.canSeek ||
				currentBar.programDurationSeconds !== nextBar.programDurationSeconds ||
				(currentBar.items?.map((item) => item.id).join('|') ?? '') !==
					(nextBar.items?.map((item) => item.id).join('|') ?? '')
			) {
				patch.broadcastProgramBar = nextBar;
			}
		}
		if (Object.keys(patch).length > 0) {
			audioStore.updateTrackMetadata(patch);
		}
	});

	$effect(() => {
		const track = audioStore.currentTrack;

		if (!track || track.broadcastId !== broadcast.id) return;
		const nextMarkers = broadcastProgressMarkers;
		const nextMoments = broadcastMoments;
		const nextCommunity = Boolean(broadcast.hostUserId);
		const patch: {
			broadcastProgressMarkers?: typeof nextMarkers;
			broadcastProgramMoments?: typeof nextMoments;
			broadcastIsCommunity?: boolean;
		} = {};
		if (JSON.stringify(track.broadcastProgressMarkers ?? null) !== JSON.stringify(nextMarkers)) {
			patch.broadcastProgressMarkers = nextMarkers;
		}
		if (JSON.stringify(track.broadcastProgramMoments ?? null) !== JSON.stringify(nextMoments)) {
			patch.broadcastProgramMoments = nextMoments;
		}
		if (track.broadcastIsCommunity !== nextCommunity) patch.broadcastIsCommunity = nextCommunity;
		if (Object.keys(patch).length > 0) audioStore.updateTrackMetadata(patch);
	});

	let initialLiveSyncedForId: string | null = null;
	$effect(() => {
		const broadcastId = broadcast.id;
		if (kind !== 'live' || !isCurrentBroadcast) return;
		if (audioStore.isLoading || audioStore.isPlaying) {
			if (audioStore.isPlaying) initialLiveSyncedForId = broadcastId;
			return;
		}
		if (initialLiveSyncedForId === broadcastId) return;
		initialLiveSyncedForId = broadcastId;
		const targetOffset = untrack(() => liveOffset);
		const current = untrack(() => audioStore.currentTime);
		if (Math.abs(current - targetOffset) > 2) {
			audioStore.seek(targetOffset, false);
		}
	});

	$effect(() => {
		const pending = pendingLiveSeek;
		if (!pending) return;
		if (kind !== 'live' || pending.broadcastId !== broadcast.id) {
			pendingLiveSeek = null;
			return;
		}
		if (!loadedBroadcastItemMatches() || audioStore.isLoading) return;
		audioStore.seek(computeLiveOffset(broadcast, clockSkew, Date.now()), false);
		pendingLiveSeek = null;
	});

	let hostRateSyncId: string | null = null;
	let hostRateLastAudio = 1;
	let hostRateLastServer = 1;

	$effect(() => {
		const serverRate = normalizeBroadcastPlaybackRate(broadcast.playbackRate);
		const localRate = normalizeBroadcastPlaybackRate(audioStore.playbackRate);
		if (kind !== 'live' || !isHostController) {
			hostRateSyncId = null;
			return;
		}
		if (hostRateSyncId !== broadcast.id) {
			hostRateSyncId = broadcast.id;
			hostRateLastServer = serverRate;
			hostRateLastAudio = serverRate;
			if (Math.abs(localRate - serverRate) > 0.001) audioStore.playbackRate = serverRate;
			return;
		}
		if (Math.abs(serverRate - hostRateLastServer) > 0.001) {
			hostRateLastServer = serverRate;
			hostRateLastAudio = serverRate;
			if (Math.abs(localRate - serverRate) > 0.001) audioStore.playbackRate = serverRate;
			return;
		}
		if (Math.abs(localRate - hostRateLastAudio) > 0.001) {
			hostRateLastAudio = localRate;
			void hostSetPlaybackRate(localRate);
		}
	});

	$effect(() => {
		if (kind !== 'live' || isHostController || !isCurrentBroadcast || !broadcast.hostUserId) return;
		const serverRate = normalizeBroadcastPlaybackRate(broadcast.playbackRate);
		if (Math.abs(normalizeBroadcastPlaybackRate(audioStore.playbackRate) - serverRate) > 0.001) {
			audioStore.playbackRate = serverRate;
		}
	});

	$effect(() => {
		if (
			kind === 'published' &&
			isCurrentBroadcast &&
			!currentReplayTrackMeta &&
			(audioStore.currentTrack?.broadcastLive === true ||
				audioStore.currentTrack?.broadcastTitle !== broadcast.title ||
				audioStore.currentTrack?.id !== broadcast.chapterId)
		) {
			audioStore.updateTrackMetadata({
				id: broadcast.chapterId,
				broadcastLive: false,
				bookId: broadcast.bookId,
				volumeId: broadcast.volumeId,
				versionId: broadcast.versionId || 'default',
				broadcastHref: '/broadcasts/' + broadcast.id,
				broadcastTitle: broadcast.title,
				broadcastBookTitle: broadcast.bookTitle,
				broadcastVolumeTitle: broadcast.volumeTitle,
				broadcastCoverUrl: broadcast.coverUrl
			});
		}
	});

	function bookmarkClipKey(bookmark: {
		chapterId?: string;
		versionId?: string;
		timestampSeconds: number;
		endTimestampSeconds?: number | null;
	}): string {
		const range = resolveClipRangeForBookmark({
			timestampSeconds: bookmark.timestampSeconds,
			endTimestampSeconds: bookmark.endTimestampSeconds ?? null,
			durationSeconds: broadcast.durationSeconds
		});
		return [
			bookmark.chapterId ?? broadcast.chapterId,
			bookmark.versionId ?? 'default',
			range.startSeconds,
			range.endSeconds
		].join(':');
	}

	function sharedClipLookupKey(clip: {
		chapterId?: string;
		versionId?: string;
		startSeconds: number;
		endSeconds: number;
	}): string {
		return [
			clip.chapterId ?? broadcast.chapterId,
			clip.versionId ?? 'default',
			clip.startSeconds,
			clip.endSeconds
		].join(':');
	}

	function sharedClipFor(bookmark: {
		chapterId?: string;
		versionId?: string;
		timestampSeconds: number;
		endTimestampSeconds?: number | null;
	}): { id: string; isPublic: boolean } | null {
		return sharedClips[bookmarkClipKey(bookmark)] ?? null;
	}

	function bookmarkClipId(link: string): string | null {
		try {
			const base = typeof window !== 'undefined' ? window.location.origin : 'https://local';
			const url = new URL(link, base);
			const match = url.pathname.match(/^\/bookmarks\/([A-Za-z0-9_-]{1,16})$/);
			return match?.[1] ?? null;
		} catch {
			return null;
		}
	}

	async function saveSharedClip(clipId: string) {
		if (clipSaveStatus[clipId]) return;
		clipSaveStatus = { ...clipSaveStatus, [clipId]: strings.common.saving };
		try {
			const res = await fetch('/api/clips/' + encodeURIComponent(clipId) + '/save', {
				method: 'POST'
			});
			const payload = await res.json().catch(() => null);
			if (res.ok) {
				clipSaveStatus = {
					...clipSaveStatus,
					[clipId]: payload?.alreadySaved
						? strings.broadcasts.clipAlreadySaved
						: strings.broadcasts.clipAdded
				};
			} else {
				clipSaveStatus = {
					...clipSaveStatus,
					[clipId]: payload?.needsSubscription
						? strings.broadcasts.clipNeedsSub
						: strings.broadcasts.clipSaveFailed
				};
			}
		} catch {
			clipSaveStatus = { ...clipSaveStatus, [clipId]: strings.broadcasts.clipNetworkError };
		}
	}

	function isOwnSharedClip(clipId: string): boolean {
		return ownClipIds.includes(clipId);
	}

	async function loadSharedClips() {
		if (!data.isAuthenticated) return;
		try {
			const res = await fetch('/api/clips', { cache: 'no-store' });
			if (!res.ok) return;
			const payload = await res.json();
			ownClipIds = Array.isArray(payload.clips)
				? payload.clips.map((clip: { id: string }) => clip.id)
				: [];
			if (!isHost) return;
			const map: Record<string, { id: string; isPublic: boolean }> = {};
			for (const clip of payload.clips ?? []) {
				map[sharedClipLookupKey(clip)] = { id: clip.id, isPublic: clip.isPublic };
			}
			sharedClips = map;
		} catch {
			// Best effort.
		}
	}

	$effect(() => {
		if (data.isAuthenticated) void loadSharedClips();
	});

	function seekBookmark(bookmark: {
		timestampSeconds: number;
		programTimeSeconds?: number | null;
	}) {
		if (kind === 'published' && bookmark.programTimeSeconds != null) {
			seekReplayProgramTime(bookmark.programTimeSeconds, { play: true, fromUser: true });
			return;
		}
		if (kind === 'live' && isHostController && bookmark.programTimeSeconds != null) {
			void hostSeekLiveProgramTime(bookmark.programTimeSeconds).then((ok) => {
				if (ok && !audioStore.isPlaying) audioStore.play();
			});
			return;
		}
		if (!isCurrentBroadcast) {
			startListening();
			setTimeout(() => audioStore.seek(bookmark.timestampSeconds), 350);
			return;
		}
		audioStore.seek(bookmark.timestampSeconds);
	}

	async function copyBookmarkLink(clipId: string) {
		if (typeof navigator === 'undefined' || !navigator.clipboard) {
			bookmarkStatus =
				strings.broadcasts.bookmarkLinkPrefix + location.origin + '/bookmarks/' + clipId;
			return;
		}
		try {
			await navigator.clipboard.writeText(location.origin + '/bookmarks/' + clipId);
			bookmarkStatus = strings.broadcasts.bookmarkLinkCopied;
		} catch {
			bookmarkStatus = strings.broadcasts.bookmarkLinkCopyFailed;
		}
	}

	async function shareBookmark(bookmark: {
		chapterId?: string;
		timestampSeconds: number;
		versionId?: string;
		endTimestampSeconds?: number | null;
		note?: string | null;
	}) {
		bookmarkStatus = null;
		const existing = sharedClipFor(bookmark);
		if (existing) {
			if (!existing.isPublic) {
				const res = await fetch('/api/clips/' + existing.id, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ isPublic: true })
				});
				if (!res.ok) {
					bookmarkStatus = strings.broadcasts.bookmarkPublicFailed;
					return;
				}
				sharedClips = {
					...sharedClips,
					[bookmarkClipKey(bookmark)]: { ...existing, isPublic: true }
				};
			}
			await copyBookmarkLink(existing.id);
			return;
		}
		bookmarkBusy = true;
		const result = await shareBookmarkClip({
			chapterId: bookmark.chapterId ?? broadcast.chapterId,
			versionId: bookmark.versionId,
			startSeconds: bookmark.timestampSeconds,
			endSeconds: bookmark.endTimestampSeconds,
			note: bookmark.note
		});
		bookmarkBusy = false;
		if (!result.ok) {
			bookmarkStatus = result.error;
			return;
		}
		sharedClips = {
			...sharedClips,
			[bookmarkClipKey(bookmark)]: { id: result.id, isPublic: true }
		};
		bookmarkStatus = result.copied
			? strings.broadcasts.bookmarkLinkCopied
			: strings.broadcasts.bookmarkLinkPrefix + result.url;
	}

	async function toggleBookmarkPublic(bookmark: {
		chapterId?: string;
		versionId?: string;
		timestampSeconds: number;
		endTimestampSeconds?: number | null;
	}) {
		const clip = sharedClipFor(bookmark);
		if (!clip) return;
		const isPublic = !clip.isPublic;
		const res = await fetch('/api/clips/' + clip.id, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ isPublic })
		});
		if (res.ok) {
			sharedClips = {
				...sharedClips,
				[bookmarkClipKey(bookmark)]: { ...clip, isPublic }
			};
			bookmarkStatus = isPublic
				? strings.broadcasts.bookmarkPublicEnabled
				: strings.broadcasts.bookmarkPublicDisabled;
		}
	}

	function editBookmark(bookmark: {
		id: string;
		chapterId?: string;
		versionId?: string;
		broadcastItemId?: string | null;
		programTimeSeconds?: number | null;
		timestampSeconds: number;
		endTimestampSeconds?: number | null;
		note?: string | null;
	}) {
		editingBookmarkId = bookmark.id;
		const item =
			(bookmark.broadcastItemId
				? broadcast.items.find((entry) => entry.id === bookmark.broadcastItemId)
				: undefined) ??
			broadcast.items.find(
				(entry) =>
					entry.chapterId === bookmark.chapterId &&
					normalizeVersionId(entry.versionId) === normalizeVersionId(bookmark.versionId)
			);
		editingBookmarkItemId = item?.id ?? bookmark.broadcastItemId ?? null;
		let programContext = null;
		if (kind === 'published' && item) {
			const candidates = replayTimeline.segments.filter((segment) => segment.itemId === item.id);
			const segment =
				candidates.find(
					(candidate) =>
						bookmark.programTimeSeconds != null &&
						bookmark.programTimeSeconds >= candidate.programStartSeconds &&
						bookmark.programTimeSeconds <= candidate.programEndSeconds
				) ??
				candidates.find(
					(candidate) =>
						bookmark.timestampSeconds >= candidate.audioStartSeconds &&
						bookmark.timestampSeconds <= candidate.audioEndSeconds
				) ??
				candidates[0];
			if (segment) {
				programContext = {
					...replayTrackMetaForSegment(segment, replayTimeline.programDurationSeconds),
					chapterTitle: item.title
				};
			}
		}
		bookmarkEditTarget = {
			title: broadcast.title,
			subtitle: item?.title ?? broadcast.chapterTitle,
			audioUrl: item?.audioUrl ?? broadcast.audioUrl,
			durationSeconds: item?.durationSeconds ?? broadcast.durationSeconds,
			initialStart: bookmark.timestampSeconds,
			initialEnd: bookmark.endTimestampSeconds ?? null,
			initialNote: bookmark.note ?? '',
			programContext
		};
		bookmarkEditOpen = true;
	}

	async function saveBookmarkEdit(payload: BookmarkSavePayload) {
		if (!editingBookmarkId) return;
		bookmarkBusy = true;
		const updated = await bookmarkService.updateBookmark(editingBookmarkId, {
			...payload,
			...(editingBookmarkItemId ? { broadcastItemId: editingBookmarkItemId } : {})
		});
		bookmarkBusy = false;
		if (!updated) {
			bookmarkStatus = strings.broadcasts.bookmarkUpdateFailed;
			return;
		}
		bookmarkEditOpen = false;
		bookmarkStatus = strings.broadcasts.bookmarkUpdated;
	}

	async function removeBookmark(bookmark: { id: string }) {
		await bookmarkService.deleteBookmark(bookmark.id);
		replayHostBookmarksByItem = Object.fromEntries(
			Object.entries(replayHostBookmarksByItem).map(([itemId, rows]) => [
				itemId,
				rows.filter((row) => row.id !== bookmark.id)
			])
		);
		bookmarkStatus = strings.broadcasts.bookmarkDeleted;
	}

	const newestMessages = $derived([...visibleMessages].reverse());

	async function loadOlderMessages() {
		if (!hasMoreMessages || loadingOlder || messages.length === 0) return;
		loadingOlder = true;
		try {
			const oldest = messages[0];
			const before = oldest?.createdAt ? new Date(oldest.createdAt).toISOString() : '';
			const queryParts: string[] = [];
			if (before) queryParts.push('before=' + encodeURIComponent(before));
			if (oldest?.id) queryParts.push('beforeId=' + encodeURIComponent(oldest.id));
			if (kind === 'published' && chatByRecording) {
				queryParts.push('programTime=' + Math.floor(pageTimelineTime));
			}
			const res = await fetch(
				'/api/broadcasts/' + broadcast.id + '/messages?' + queryParts.join('&'),
				{ cache: 'no-store' }
			);
			if (!res.ok) return;
			const payload = await res.json();
			const older = Array.isArray(payload.messages) ? payload.messages : [];
			hasMoreMessages = Boolean(payload.hasMore);
			if (older.length) messages = [...older, ...messages];
		} finally {
			loadingOlder = false;
		}
	}

	const currentUserId = $derived(data.user?.id ?? null);
	const MAX_CHAT = 500;
	const ALLOWED_LINK_HOSTS = [
		't.me',
		'telegram.me',
		'telegram.org',
		'boosty.to',
		'discord.gg',
		'discord.com',
		'hedgehog-inc.one',
		'hedgehog-inc.ru'
	];

	function isAllowedLink(raw: string): boolean {
		try {
			const url = new URL(raw);
			const host = url.hostname.toLowerCase();
			const hosts =
				typeof window === 'undefined'
					? ALLOWED_LINK_HOSTS
					: [...ALLOWED_LINK_HOSTS, window.location.hostname.toLowerCase()];
			return hosts.some((allowed) => host === allowed || host.endsWith('.' + allowed));
		} catch {
			return false;
		}
	}

	async function setReplyTo(message: ChatMessage) {
		replyToMessage = message;
		clearChatError();
		await tick();
		chatInputEl?.focus();
	}

	function clearReplyTo() {
		replyToMessage = null;
		clearChatError();
	}

	async function startEditingMessage(message: ChatMessage) {
		if (message.sticker || message.gif) return;
		editingMessageId = message.id;
		replyToMessage = null;
		pendingLink = null;
		pendingPreview = null;
		pendingIllustrations = [];
		pendingMoments = [];
		selectedIllustrationIds = [];
		selectedMomentKeys = [];
		mentionMode = null;
		mentionSource = null;
		mentionQuery = '';
		attachMenuOpen = false;
		chatText = message.body;
		clearChatError();
		await tick();
		chatInputEl?.focus();
		chatInputEl?.setSelectionRange(chatText.length, chatText.length);
	}

	function cancelEditingMessage() {
		editingMessageId = null;
		chatText = '';
		clearChatError();
		chatInputEl?.focus();
	}

	async function loadPendingPreview(link: string) {
		pendingPreview = null;
		try {
			const res = await fetch('/api/link-preview', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ url: link })
			});
			if (!res.ok || pendingLink !== link) return;
			const payload = await res.json();
			if (pendingLink === link && payload.preview) pendingPreview = payload.preview;
		} catch {
			// The preview is optional; the link itself still works.
		}
	}

	function handleChatScroll(event: Event) {
		const el = event.currentTarget as HTMLDivElement;
		if (!hasMoreMessages || loadingOlder) return;
		if (el.scrollTop < -(el.scrollHeight - el.clientHeight - 120)) {
			void loadOlderMessages();
		}
	}

	function showChatNotice(text: string) {
		chatNotice = text;
		if (chatNoticeTimer) clearTimeout(chatNoticeTimer);
		chatNoticeTimer = setTimeout(() => {
			chatNotice = '';
			chatNoticeTimer = null;
		}, 4000);
	}

	async function scrollToMessage(messageId: string | null) {
		if (!messageId || !messagesEl) return;
		const find = () =>
			messagesEl?.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`) ?? null;
		let element = find();
		let attempts = 0;
		while (!element && hasMoreMessages && attempts < 5) {
			await loadOlderMessages();
			await tick();
			element = find();
			attempts++;
		}
		if (!element) {
			showChatNotice(strings.broadcasts.chatMessageNotFound);
			return;
		}
		highlightedMessageId = messageId;
		const containerRect = messagesEl.getBoundingClientRect();
		const elRect = element.getBoundingClientRect();
		const delta = elRect.top - containerRect.top - (containerRect.height - elRect.height) / 2;
		messagesEl.scrollTo({ top: messagesEl.scrollTop + delta, behavior: 'smooth' });
		markMentionRead(messageId);
		setTimeout(() => {
			if (highlightedMessageId === messageId) highlightedMessageId = null;
		}, 1800);
	}

	let deepLinkedMessageId: string | null = null;
	$effect(() => {
		if (typeof window === 'undefined') return;
		const messageId = page.url.searchParams.get('message');
		if (!messageId || !messagesEl || deepLinkedMessageId === messageId) return;
		deepLinkedMessageId = messageId;
		void tick().then(async () => {
			await scrollToMessage(messageId);
			const url = new URL(page.url);
			url.searchParams.delete('message');
			window.history.replaceState(window.history.state, '', url);
		});
	});

	function clearChatError() {
		chatError = '';
		showLinkHint = false;
	}

	function attachPastedLink(event: ClipboardEvent) {
		const pasted = event.clipboardData?.getData('text') ?? '';
		const link = linkFromText(pasted);
		if (!link) return;
		event.preventDefault();
		if (!isAllowedLink(link)) {
			chatError = '';
			showLinkHint = true;
			return;
		}
		pendingLink = link;
		pendingPreview = null;
		chatText = pasted.replace(link, '').trim();
		clearChatError();
		void loadPendingPreview(link);
	}

	function removePendingLink() {
		pendingLink = null;
		pendingPreview = null;
		clearChatError();
	}

	function updateMentionState() {
		const input = chatInputEl;
		if (!input) return;
		const before = chatText.slice(0, input.selectionStart ?? chatText.length);
		const match = before.match(/(?:^|\s)@([^\s@]*)$/);
		if (match) {
			mentionMode = 'users';
			mentionSource = 'typing';
			mentionQuery = match[1] ?? '';
			mentionActiveIndex = 0;
			attachMenuOpen = false;
		} else if (mentionSource === 'typing') {
			mentionMode = null;
			mentionSource = null;
			mentionQuery = '';
		}
	}

	async function insertUserMention(name: string) {
		if (name === currentUserName) return;
		const input = chatInputEl;
		const cursor = input?.selectionStart ?? chatText.length;
		const before = chatText.slice(0, cursor);
		const at = before.lastIndexOf('@');
		const next =
			at >= 0
				? before.slice(0, at) + '@' + name + ' ' + chatText.slice(cursor)
				: chatText + (chatText && !chatText.endsWith(' ') ? ' ' : '') + '@' + name + ' ';
		chatText = next.slice(0, MAX_CHAT);
		if (!mentionTags.includes(name)) mentionTags = [...mentionTags, name];
		mentionMode = null;
		mentionSource = null;
		mentionQuery = '';
		mentionActiveIndex = 0;
		await tick();
		input?.focus();
		input?.setSelectionRange(chatText.length, chatText.length);
	}

	function removeMentionTag(direction: 'backspace' | 'delete'): boolean {
		const input = chatInputEl;
		if (!input || !mentionTags.length) return false;
		if (input.selectionStart !== input.selectionEnd) return false;
		const cursor = input.selectionStart ?? chatText.length;
		const before = chatText.slice(0, cursor);
		const after = chatText.slice(cursor);
		for (const name of [...mentionTags].sort((a, b) => b.length - a.length)) {
			const tag = '@' + name;
			if (direction === 'backspace') {
				const withSpace = before.endsWith(tag + ' ');
				if (!withSpace && !before.endsWith(tag)) continue;
				const removed = withSpace ? tag.length + 1 : tag.length;
				const start = cursor - removed;
				chatText = chatText.slice(0, start) + after;
				mentionTags = mentionTags.filter((item) => item !== name);
				void tick().then(() => {
					chatInputEl?.focus();
					chatInputEl?.setSelectionRange(start, start);
					updateMentionState();
				});
				return true;
			}
			const withSpace = after.startsWith(tag + ' ');
			if (!withSpace && !after.startsWith(tag)) continue;
			const removed = withSpace ? tag.length + 1 : tag.length;
			chatText = before + after.slice(removed);
			mentionTags = mentionTags.filter((item) => item !== name);
			void tick().then(() => {
				chatInputEl?.focus();
				chatInputEl?.setSelectionRange(cursor, cursor);
				updateMentionState();
			});
			return true;
		}
		return false;
	}

	async function openUserPicker(source: 'typing' | 'button') {
		mentionMode = 'users';
		mentionSource = source;
		mentionQuery = '';
		attachMenuOpen = false;
		await tick();
		chatInputEl?.focus();
	}

	function openIllustrationPicker() {
		mentionMode = 'illustrations';
		mentionSource = 'button';
		mentionQuery = '';
		selectedIllustrationIds = [];
		attachMenuOpen = false;
	}

	function toggleIllustrationTag(id: string) {
		selectedIllustrationIds = selectedIllustrationIds.includes(id)
			? selectedIllustrationIds.filter((item) => item !== id)
			: [...selectedIllustrationIds, id];
	}

	function cancelIllustrationPicker() {
		mentionMode = null;
		mentionSource = null;
		selectedIllustrationIds = [];
		void tick().then(() => chatInputEl?.focus());
	}

	function confirmIllustrationTags() {
		pendingIllustrations = programImages.filter((image) =>
			selectedIllustrationIds.includes(image.id)
		);
		mentionMode = null;
		mentionSource = null;
		selectedIllustrationIds = [];
		void tick().then(() => chatInputEl?.focus());
	}

	function removePendingIllustration(id: string) {
		pendingIllustrations = pendingIllustrations.filter((image) => image.id !== id);
	}

	function openMomentPicker() {
		mentionMode = 'moments';
		mentionSource = 'button';
		mentionQuery = '';
		selectedMomentKeys = [];
		attachMenuOpen = false;
	}

	function toggleMomentKey(key: string) {
		selectedMomentKeys = selectedMomentKeys.includes(key)
			? selectedMomentKeys.filter((item) => item !== key)
			: [...selectedMomentKeys, key];
	}

	function cancelMomentPicker() {
		mentionMode = null;
		mentionSource = null;
		selectedMomentKeys = [];
		void tick().then(() => chatInputEl?.focus());
	}

	function confirmMomentTags() {
		pendingMoments = broadcastMoments.filter((moment) => selectedMomentKeys.includes(moment.key));
		mentionMode = null;
		mentionSource = null;
		selectedMomentKeys = [];
		void tick().then(() => chatInputEl?.focus());
	}

	function removePendingMoment(key: string) {
		pendingMoments = pendingMoments.filter((moment) => moment.key !== key);
	}

	function cycleMention(delta: number) {
		const list = filteredParticipants;
		if (!list.length) return;
		if (list.length === 1) {
			void insertUserMention(list[0].name);
			return;
		}
		mentionActiveIndex = (mentionActiveIndex + delta + list.length) % list.length;
	}

	function chooseActiveMention() {
		const list = filteredParticipants;
		if (!list.length) return;
		const participant = list[Math.min(mentionActiveIndex, list.length - 1)];
		if (participant) void insertUserMention(participant.name);
	}

	function handleChatKeydown(event: KeyboardEvent) {
		if (editingMessageId && event.key === 'Escape') {
			event.preventDefault();
			cancelEditingMessage();
			return;
		}
		if (event.key === 'Backspace' && removeMentionTag('backspace')) {
			event.preventDefault();
			return;
		}
		if (event.key === 'Delete' && removeMentionTag('delete')) {
			event.preventDefault();
			return;
		}
		if (mentionMode === 'users') {
			if (event.key === 'Tab') {
				event.preventDefault();
				cycleMention(event.shiftKey ? -1 : 1);
				return;
			}
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
				event.preventDefault();
				cycleMention(event.key === 'ArrowDown' ? 1 : -1);
				return;
			}
			if (event.key === 'Enter') {
				event.preventDefault();
				chooseActiveMention();
				return;
			}
			if (event.key === 'Escape') {
				event.preventDefault();
				mentionMode = null;
				mentionSource = null;
				mentionQuery = '';
				return;
			}
			// Let the user keep typing so the suggestion list filters.
			return;
		}
		if (mentionMode) {
			// Let native deletion run so a bare "@" can be removed and the
			// picker can close through updateMentionState().
			if (event.key === 'Backspace' || event.key === 'Delete') return;
			event.preventDefault();
			return;
		}
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (myMute || (!canManage && slowModeWaitSeconds > 0)) return;
		(event.currentTarget as HTMLTextAreaElement).closest('form')?.requestSubmit();
	}

	function handleChatInput() {
		clearChatError();
		if (editingMessageId) return;
		updateMentionState();
		if (pendingLink) return;
		const link = linkFromText(chatText);
		if (!link || link !== chatText.trim()) return;
		if (isAllowedLink(link)) {
			pendingLink = link;
			pendingPreview = null;
			chatText = '';
			void loadPendingPreview(link);
		} else {
			chatError = '';
			showLinkHint = true;
		}
	}

	function formatCountdown(ms: number): string {
		const total = Math.max(0, Math.ceil(ms / 1000));
		const pad = (value: number) => String(value).padStart(2, '0');
		const days = Math.floor(total / 86_400);
		const hours = Math.floor((total % 86_400) / 3_600);
		const minutes = Math.floor((total % 3_600) / 60);
		const seconds = total % 60;
		const time = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
		return days > 0 ? strings.broadcasts.countdownDays(days, time) : time;
	}

	function finishAutoplayPriming() {
		if (!autoplayPriming) return;
		autoplayPriming = false;
		audioStore.isMuted = autoplayWasMuted;
		htmlAudio.setMuted(autoplayWasMuted);
		if (autoplayTimer) {
			clearTimeout(autoplayTimer);
			autoplayTimer = null;
		}
	}

	function startListeningWithAutoplay() {
		autoplayWasMuted = audioStore.isMuted;
		autoplayPriming = true;
		audioStore.isMuted = true;
		htmlAudio.setMuted(true);
		startListening();
		if (autoplayTimer) clearTimeout(autoplayTimer);
		autoplayTimer = setTimeout(finishAutoplayPriming, 4000);
	}

	function updateClock(server: string) {
		const parsed = new Date(server).getTime();
		if (Number.isNaN(parsed)) return;
		serverNow = server;
		clockSkew = Date.now() - parsed;
		if (kind === 'live' && isCurrentBroadcast) {
			audioStore.updateTrackMetadata({ clockSkewMs: clockSkew });
		}
	}

	let pendingLiveSeek: { broadcastId: string } | null = $state(null);

	function loadedBroadcastItemMatches(state: BroadcastState = broadcast): boolean {
		const track = audioStore.currentTrack;
		if (!track || track.broadcastId !== state.id) return false;
		if (String(track.id ?? '') !== state.chapterId) return false;
		if (normalizeVersionId(track.versionId) !== normalizeVersionId(state.versionId || 'default')) {
			return false;
		}
		const trackItemId = typeof track.broadcastItemId === 'string' ? track.broadcastItemId : null;
		return trackItemId === (state.currentItemId ?? null);
	}

	function buildBroadcastTrack(offsetOverride?: number): Track {
		const requested = Number(page.url.searchParams.get('t') ?? 0);
		const savedOffset = replayResumeOffset(data.savedProgress, broadcast.durationSeconds);
		const offset =
			offsetOverride ??
			(kind === 'live'
				? liveOffset
				: Number.isFinite(requested) && requested > 0
					? Math.min(requested, broadcast.durationSeconds)
					: savedOffset);
		const parsedPlaybackUpdatedAt = broadcast.playbackUpdatedAt
			? new Date(broadcast.playbackUpdatedAt).getTime()
			: null;
		const liveItem =
			broadcast.items.find((item) => item.id === broadcast.currentItemId) ??
			broadcast.items[0] ??
			null;
		const liveBookmarkScope: BroadcastBookmarkItemScope = {
			itemId: broadcast.currentItemId ?? null,
			chapterId: liveItem?.chapterId ?? broadcast.chapterId,
			versionId: normalizeVersionId(liveItem?.versionId ?? broadcast.versionId)
		};
		const liveImages = filterBroadcastIllustrationsForItem(programImages, liveBookmarkScope);
		const liveBookmarks = filterBookmarksForBroadcastItem(liveHostBookmarks, liveBookmarkScope);
		return {
			id: broadcast.chapterId,
			url: broadcast.audioUrl,
			title: broadcast.title,
			album: broadcast.chapterTitle,
			artist: broadcast.bookTitle,
			bookId: broadcast.bookId,
			volumeId: broadcast.volumeId,
			versionId: broadcast.versionId || 'default',
			duration: broadcast.durationSeconds,
			startTime: offset > 0 ? offset : kind === 'live' ? 0.001 : undefined,
			broadcastId: broadcast.id,
			broadcastItemId: broadcast.currentItemId ?? null,
			broadcastHref: '/broadcasts/' + broadcast.id,
			broadcastTitle: broadcast.title,
			broadcastBookTitle: broadcast.bookTitle,
			broadcastVolumeTitle: broadcast.volumeTitle,
			broadcastCoverUrl: broadcast.coverUrl,
			broadcastLive: kind === 'live',
			broadcastHost: isHost,
			broadcastIsCommunity: Boolean(broadcast.hostUserId),
			broadcastProgressMarkers,
			broadcastProgramMoments: broadcastMoments,
			...(kind === 'live'
				? {
						broadcastProgramBar: buildBroadcastLiveProgramBar(broadcast, {
							canSeek: isHostController && Boolean(broadcast.hostUserId)
						})
					}
				: {}),
			broadcastBookmarks: liveBookmarks,
			broadcastBookmarksVisible: isHost ? showBroadcastBookmarks : true,
			broadcastSpoilersHidden: timingIllustrations,
			broadcastStartedAt: broadcast.startedAt ? new Date(broadcast.startedAt).getTime() : undefined,
			broadcastPlaybackPosition:
				broadcast.playbackPositionSeconds != null &&
				Number.isFinite(broadcast.playbackPositionSeconds)
					? broadcast.playbackPositionSeconds
					: null,
			broadcastPlaybackUpdatedAt:
				parsedPlaybackUpdatedAt != null && Number.isFinite(parsedPlaybackUpdatedAt)
					? parsedPlaybackUpdatedAt
					: null,
			broadcastPlaybackPlaying: Boolean(broadcast.playbackPlaying),
			broadcastPlaybackRate: normalizeBroadcastPlaybackRate(broadcast.playbackRate),
			clockSkewMs: kind === 'live' ? clockSkew : undefined,
			illustrationTimes: liveImages.map((image) => image.showAtSeconds),
			illustrations: liveImages.map((image) => ({
				id: image.id,
				imageUrl: image.imageUrl,
				showAtSeconds: image.showAtSeconds
			})),
			artwork: broadcast.coverUrl ?? programImages[0]?.imageUrl ?? '/logo.webp'
		};
	}

	function startListening() {
		if (kind === 'published') {
			const currentReplay = isCurrentBroadcast && !audioStore.currentTrack?.broadcastLive;
			const currentDuration = audioStore.duration || Number(audioStore.currentTrack?.duration ?? 0);
			const currentAtEnd = currentDuration > 0 && audioStore.currentTime >= currentDuration - 0.25;
			if (currentReplay && !replayCompleted && !currentAtEnd) {
				audioStore.play();
				return;
			}
			const target = replayCompleted || currentAtEnd ? 0 : replayStartProgramTime;
			replayCompleted = false;
			seekReplayProgramTime(target, { play: true });
			return;
		}
		audioStore.setQueueAndPlay([buildBroadcastTrack()], 0);
		if (kind === 'live') pendingLiveSeek = { broadcastId: broadcast.id };
	}

	function syncLiveAudioToCurrentItem(
		options: { forcePlay?: boolean; startIfMissing?: boolean } = {}
	): boolean {
		if (kind !== 'live' || !broadcast.audioUrl) return false;
		const track = audioStore.currentTrack;
		const hasBroadcastTrack = Boolean(track && track.broadcastId === broadcast.id);
		if (!hasBroadcastTrack && !options.startIfMissing) return false;
		if (hasBroadcastTrack && loadedBroadcastItemMatches()) return false;
		const shouldPlay = options.forcePlay ?? audioStore.isPlaying;
		const offset = computeLiveOffset(broadcast, clockSkew, Date.now());
		const nextTrack = buildBroadcastTrack(offset);
		if (shouldPlay) {
			audioStore.setQueueAndPlay([nextTrack], 0);
		} else {
			audioStore.isLoading = true;
			audioStore.setQueue([nextTrack], 0);
		}
		pendingLiveSeek = { broadcastId: broadcast.id };
		return true;
	}

	function buildReplayTrackBase(
		segment: BroadcastReplaySegment,
		audioPositionSeconds: number,
		timeline: BroadcastReplayTimeline
	): Track {
		const item = segment.item;
		const itemDuration =
			Number.isFinite(item.durationSeconds) && item.durationSeconds > 0 ? item.durationSeconds : 0;
		const clampedAudio = Math.max(0, Math.min(audioPositionSeconds, itemDuration));
		const needsReplayMeta =
			timeline.segments.length > 1 ||
			segment.programStartSeconds !== 0 ||
			segment.audioStartSeconds !== 0;
		const itemScope: BroadcastBookmarkItemScope = {
			itemId: item.id || null,
			chapterId: item.chapterId,
			versionId: normalizeVersionId(item.versionId)
		};
		const itemImages = filterBroadcastIllustrationsForItem(programImages, itemScope);
		const itemBookmarks = filterBookmarksForBroadcastItem(
			replayHostBookmarksByItem[segment.itemId] ?? liveHostBookmarks,
			itemScope
		);
		return {
			id: item.chapterId,
			url: item.audioUrl,
			title: broadcast.title,
			album: item.title,
			artist: item.bookTitle,
			bookId: item.bookId,
			volumeId: item.volumeId,
			versionId: item.versionId || 'default',
			duration: itemDuration,
			startTime: clampedAudio,
			broadcastId: broadcast.id,
			broadcastItemId: item.id,
			broadcastHref: '/broadcasts/' + broadcast.id,
			broadcastTitle: broadcast.title,
			broadcastBookTitle: item.bookTitle,
			broadcastVolumeTitle: item.volumeTitle,
			broadcastCoverUrl: broadcast.coverUrl,
			broadcastLive: false,
			broadcastHost: false,
			broadcastIsCommunity: Boolean(broadcast.hostUserId),
			broadcastProgressMarkers,
			broadcastProgramMoments: broadcastMoments,
			broadcastBookmarks: itemBookmarks,
			broadcastBookmarksVisible: true,
			broadcastSpoilersHidden: timingIllustrations,
			artwork: broadcast.coverUrl ?? programImages[0]?.imageUrl ?? '/logo.webp',
			illustrationTimes: itemImages.map((image) => image.showAtSeconds),
			illustrations: itemImages.map((image) => ({
				id: image.id,
				imageUrl: image.imageUrl,
				showAtSeconds: image.showAtSeconds
			})),
			broadcastProgramBar: buildBroadcastReplayProgramBar(timeline, broadcast.id, {
				canSeek: true
			}),
			...(needsReplayMeta
				? {
						broadcastReplay: replayTrackMetaForSegment(segment, timeline.programDurationSeconds)
					}
				: {})
		};
	}

	function buildReplayTrack(segment: BroadcastReplaySegment, audioPositionSeconds: number): Track {
		const track = buildReplayTrackBase(segment, audioPositionSeconds, replayTimeline);
		const segmentIndex = replayTimeline.segments.findIndex(
			(candidate) => candidate.id === segment.id
		);
		if (segmentIndex >= 0) {
			const remaining = replayTimeline.segments
				.slice(segmentIndex + 1)
				.map((next) => buildReplayTrackBase(next, next.audioStartSeconds, replayTimeline));
			if (remaining.length > 0) track.broadcastReplayQueue = remaining;
		}
		return track;
	}

	function finishReplayPlayback() {
		replayCompleted = true;
		audioStore.pause();
		broadcastProgressSync.record(
			broadcast.id,
			'replay',
			Math.floor(replayTimeline.programDurationSeconds),
			true,
			broadcast.title
		);
		void broadcastProgressSync.flush();
	}

	function loadReplaySegment(
		segment: BroadcastReplaySegment,
		audioPositionSeconds: number,
		play: boolean
	) {
		const track = buildReplayTrack(segment, audioPositionSeconds);
		audioStore.playbackRate = normalizeBroadcastPlaybackRate(segment.playbackRate);
		const previous = audioStore.currentTrack;
		const sameAudioKey = Boolean(
			previous &&
			previous.broadcastId === broadcast.id &&
			!previous.broadcastLive &&
			String(previous.id ?? '') === segment.item.chapterId &&
			normalizeVersionId(previous.versionId) ===
				normalizeVersionId(segment.item.versionId || 'default')
		);
		replayCompleted = false;
		const itemDuration =
			Number.isFinite(segment.item.durationSeconds) && segment.item.durationSeconds > 0
				? segment.item.durationSeconds
				: 0;
		const clampedAudio = Math.max(0, Math.min(audioPositionSeconds, itemDuration));
		if (play) {
			audioStore.setQueueAndPlay([track], 0);
		} else {
			const sameLoadedAudio = sameAudioKey && Boolean(htmlAudio.getAudioElement()?.src);
			if (!sameLoadedAudio) audioStore.isLoading = true;
			audioStore.setQueue([track], 0);
			audioStore.syncTime(clampedAudio, itemDuration);
			if (sameLoadedAudio) audioStore.seek(clampedAudio, false);
		}
	}

	function seekReplayProgramTime(
		programSeconds: number,
		options: {
			play?: boolean;
			fromUser?: boolean;
			fromUndo?: boolean;
			previousProgramTime?: number;
		} = {}
	): boolean {
		if (kind !== 'published') return false;
		previewProgramTime = null;
		const previousProgramTime = options.previousProgramTime ?? pageTimelineTime;
		const play = options.play ?? audioStore.isPlaying;
		if (options.fromUser && Math.abs(programSeconds - previousProgramTime) > 10) {
			audioStore.rememberProgramSeek(previousProgramTime);
			const request = ++replayHistoryUndoRequest;
			void db.history
				.get('broadcast:' + broadcast.id)
				.then((entry) => {
					if (request === replayHistoryUndoRequest) replayHistoryUndoSnapshot = entry ?? null;
				})
				.catch(() => {});
		}
		const gap = resolveBroadcastReplayGap(replayTimeline, programSeconds);
		if (gap && !audioStore.skipReplayPauses) {
			// Seek into a pause: the current track is paused without reloading it (reloading would
			// autoplay at the previous segment's boundary). After the pause event has fired, start
			// the same wall-clock countdown as a natural boundary with the requested remainder.
			replayCompleted = false;
			if (replayGapSeekTimer) clearTimeout(replayGapSeekTimer);
			audioStore.pause();
			// The gap UI (program bar + «Пропустить паузу») is read from the loaded
			// replay track. Put the previous replay segment at its end on the deck so
			// the gap timer sees the same broadcast, then wait in this paused state.
			loadReplaySegment(gap.previousSegment, gap.previousSegment.audioEndSeconds, false);
			const gapState = {
				broadcastId: broadcast.id,
				programStartSeconds: gap.gapStartSeconds,
				programEndSeconds: gap.gapEndSeconds,
				remainingSeconds: gap.remainingSeconds
			};
			const nextTrack = buildReplayTrack(gap.nextSegment, gap.nextSegment.audioStartSeconds);
			const seekBroadcastId = broadcast.id;
			replayGapSeekTimer = setTimeout(() => {
				replayGapSeekTimer = null;
				if (kind !== 'published' || audioStore.currentTrack?.broadcastId !== seekBroadcastId) {
					return;
				}
				audioStore.beginReplayGap(gapState);
				if (!play) audioStore.pause();
				if (typeof window !== 'undefined') {
					window.dispatchEvent(
						new CustomEvent('broadcast:replay-gap-start', {
							detail: { broadcastId: seekBroadcastId, nextTrack }
						})
					);
				}
			}, 0);
			broadcastProgressSync.record(
				broadcast.id,
				'replay',
				Math.floor(gap.programTimeSeconds),
				false,
				broadcast.title
			);
			return true;
		}
		const resolution = resolveBroadcastReplayPosition(replayTimeline, programSeconds);
		if (resolution.status === 'completed') {
			const lastSegment = replayTimeline.segments.at(-1);
			if (lastSegment) loadReplaySegment(lastSegment, lastSegment.audioEndSeconds, false);
			finishReplayPlayback();
			return true;
		}
		loadReplaySegment(resolution.segment, resolution.audioPositionSeconds, play);
		broadcastProgressSync.record(
			broadcast.id,
			'replay',
			Math.floor(resolution.programTimeSeconds),
			false,
			broadcast.title
		);
		return true;
	}

	let hostPlaybackEpoch = 0;
	let replayHistoryUndoSnapshot: OfflineHistoryEntry | null | undefined = undefined;
	let replayHistoryUndoRequest = 0;
	let replayGapSeekTimer: ReturnType<typeof setTimeout> | null = null;
	let chatPollWatermark = new Date();

	async function poll(
		broadcastId: string,
		signal: AbortSignal,
		options: { snapshot?: boolean } = {}
	) {
		const playbackEpoch = hostPlaybackEpoch;
		const chatRevisionAtStart = chatViewRevision;
		const pollStartedAt = new Date();
		if (offlineReplayActive && isOfflineLike()) return;
		try {
			const replayProgramTime =
				kind === 'published' && chatByRecording ? Math.floor(pageTimelineTime) : null;
			const lastMessage = messages[messages.length - 1];
			const queryParts: string[] = [];
			if (replayProgramTime !== null) {
				queryParts.push('programTime=' + replayProgramTime);
				queryParts.push('limit=' + Math.min(Math.max(messages.length, 30), 200));
			} else if (!options.snapshot && lastMessage?.createdAt) {
				queryParts.push(
					'after=' + encodeURIComponent(new Date(lastMessage.createdAt).toISOString())
				);
				if (lastMessage.id) queryParts.push('afterId=' + encodeURIComponent(lastMessage.id));
				queryParts.push('editedAfter=' + encodeURIComponent(chatPollWatermark.toISOString()));
			} else if (options.snapshot) {
				queryParts.push('limit=' + Math.min(Math.max(messages.length, 30), 200));
			}
			const query = queryParts.join('&');
			const res = await fetch(
				'/api/broadcasts/' + broadcastId + '/state' + (query ? '?' + query : ''),
				{
					cache: 'no-store',
					signal
				}
			);
			if (!res.ok || signal.aborted || broadcast.id !== broadcastId) return;
			const payload = await res.json();
			if (signal.aborted || broadcast.id !== broadcastId) return;
			const chatRevisionUnchanged = chatRevisionAtStart === chatViewRevision;
			chatPollWatermark = pollStartedAt;
			updateClock(payload.serverNow);
			offlineReplayActive = false;
			if (isHost && playbackEpoch !== hostPlaybackEpoch) {
				// A poll that started before a local host action may contain the old
				// item/position. Ignore those fields until the next fresh poll, so a
				// live seek cannot be rolled back by an in-flight snapshot.
				broadcast = {
					...payload.broadcast,
					currentItemId: broadcast.currentItemId,
					playbackPositionSeconds: broadcast.playbackPositionSeconds,
					playbackUpdatedAt: broadcast.playbackUpdatedAt,
					playbackPlaying: broadcast.playbackPlaying
				};
			} else {
				broadcast = payload.broadcast;
			}
			kind = payload.broadcast.kind;
			applyProgramImages(payload.images);
			if (Array.isArray(payload.moments)) broadcastMoments = payload.moments;
			if (payload.hostBookmarksByItem && typeof payload.hostBookmarksByItem === 'object') {
				replayHostBookmarksByItem = payload.hostBookmarksByItem;
			}
			if (payload.broadcast.kind === 'published') {
				void downloads.reconcileBroadcastReplayRevision(payload.broadcast);
			}
			const switchedLiveItem = syncLiveAudioToCurrentItem();
			if (switchedLiveItem) bookmarksFetchedAt = 0;
			listeners = payload.listeners;
			if (!isHost && kind === 'live' && Date.now() - bookmarksFetchedAt > 8000) {
				bookmarksFetchedAt = Date.now();
				try {
					const bmRes = await fetch('/api/broadcasts/' + broadcastId + '/bookmarks', {
						cache: 'no-store',
						signal
					});
					if (bmRes.ok) {
						const bmPayload = await bmRes.json();
						if (Array.isArray(bmPayload.bookmarks)) {
							liveHostBookmarks = bmPayload.bookmarks;
							audioStore.updateTrackMetadata({
								broadcastBookmarks: filterBookmarksForBroadcastItem(
									bmPayload.bookmarks,
									currentBookmarkScope
								)
							});
						}
					}
				} catch {
					// Best effort.
				}
			}
			participants = Array.isArray(payload.participants) ? payload.participants : participants;
			if (chatRevisionUnchanged && 'pinnedMessage' in payload) {
				pinnedMessage = payload.pinnedMessage ?? null;
			}
			if ('myMute' in payload) {
				const prevMute = myMute;
				myMute = payload.myMute ?? null;
				if (prevMute && !myMute && chatError.startsWith(strings.broadcasts.chatMutePrefix)) {
					chatError = '';
				}
			}
			if (Array.isArray(payload.mutedUsers)) {
				mutedUsers = payload.mutedUsers;
			}
			if (Array.isArray(payload.deletedMessageIds) && payload.deletedMessageIds.length > 0) {
				const deletedSet = new Set<string>(payload.deletedMessageIds);
				messages = messages.filter((message) => !deletedSet.has(message.id));
				if (pinnedMessage && deletedSet.has(pinnedMessage.id)) {
					pinnedMessage = null;
				}
			}
			if (chatRevisionUnchanged && Array.isArray(payload.messages) && payload.messages.length) {
				const incoming = new Map<string, ChatMessage>(
					payload.messages.map((message: ChatMessage) => [message.id, message])
				);
				const known = new Set(messages.map((message) => message.id));
				messages = messages.map((message) => incoming.get(message.id) ?? message);
				messages = [
					...messages,
					...payload.messages.filter((message: ChatMessage) => !known.has(message.id))
				];
			}
			if (
				!isHost &&
				kind === 'live' &&
				isCurrentBroadcast &&
				broadcast.playbackPositionSeconds != null &&
				!broadcast.playbackPlaying &&
				audioStore.isPlaying
			) {
				audioStore.pause();
			}
			if (
				!switchedLiveItem &&
				!isHost &&
				kind === 'live' &&
				isCurrentBroadcast &&
				audioStore.isPlaying
			) {
				const drift = currentTime - liveOffset;
				if (Math.abs(drift) > 5) audioStore.seek(liveOffset, false);
			}
		} catch {
			// Polling is best-effort; if the network is gone (or a stale cached page was
			// served), fall back to the downloaded snapshot instead of stale server data.
			if (!offlineReplayActive) void activateOfflineReplaySnapshotIfNeeded(true);
		}
	}

	async function hostAction(action: string, extra: Record<string, unknown> = {}): Promise<boolean> {
		if (!canManage) return false;
		if (isBroadcastChatReadOnly(kind) && isBroadcastChatWriteAction(action)) return false;
		try {
			const res = await fetch('/api/broadcasts/' + broadcast.id + '/host', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action, ...extra })
			});
			if (!res.ok) {
				const errPayload = await res.json().catch(() => null);
				if (typeof errPayload?.message === 'string' && errPayload.message.trim()) {
					chatError = errPayload.message;
				}
				return false;
			}
			const payload = await res.json();
			if (payload?.broadcast) {
				broadcast = payload.broadcast;
				kind = payload.broadcast.kind ?? kind;
			}
			applyProgramImages(payload.images);
			if (Array.isArray(payload.moments)) broadcastMoments = payload.moments;
			if (payload.hostBookmarksByItem && typeof payload.hostBookmarksByItem === 'object') {
				replayHostBookmarksByItem = payload.hostBookmarksByItem;
			}
			if ('pinnedMessage' in payload) {
				pinnedMessage = payload.pinnedMessage ?? null;
			}
			if (Array.isArray(payload.mutedUsers)) {
				mutedUsers = payload.mutedUsers;
			}
			if (Array.isArray(payload.deletedIds) && payload.deletedIds.length > 0) {
				const deletedSet = new Set<string>(payload.deletedIds);
				messages = messages.filter((message) => !deletedSet.has(message.id));
			}
			// Invalidate any poll response that was requested before this host
			// mutation. Without it a seek/switch can flicker back to the previous
			// item until the next poll (live community seek regression).
			hostPlaybackEpoch += 1;
			return true;
		} catch {
			return false;
		}
	}

	async function hostSetChat(enabled: boolean) {
		await hostAction('chat', { enabled });
	}

	async function hostSetAutoStart(enabled: boolean) {
		await hostAction('autoStart', { enabled });
	}

	async function hostSetPlaybackRate(rate: number): Promise<boolean> {
		return hostAction('setPlaybackRate', { rate });
	}

	async function hostSetSlowMode(seconds: ChatSlowModeSeconds) {
		await hostAction('slowMode', { seconds });
	}

	async function hostPinMessage(messageId: string | null) {
		await hostAction('pin', { messageId });
	}

	async function hostMuteUser(targetUserId: string, durationMinutes: MuteDurationMinutes) {
		await hostAction('mute', { targetUserId, durationMinutes });
	}

	async function hostUnmuteUser(targetUserId: string) {
		await hostAction('unmute', { targetUserId });
	}

	function requestPurgeUser(userId: string, name: string) {
		if (!canManage || isBroadcastChatReadOnly(kind)) return;
		purgeTarget = { userId, name };
	}

	function cancelPurgeUser() {
		if (purging) return;
		purgeTarget = null;
	}

	async function confirmPurgeUser() {
		if (!purgeTarget || purging) return;
		purging = true;
		try {
			if (await purgeUserMessages(purgeTarget.userId)) purgeTarget = null;
		} finally {
			purging = false;
		}
	}

	async function hostStartBroadcast() {
		await hostAction('start');
	}

	function setSkipReplayPauses(enabled: boolean): void {
		audioStore.setSkipReplayPauses(enabled);
	}

	function rememberHostItemPosition() {
		if (kind !== 'live' || !isHostController || !broadcast.hostUserId) return;
		const itemId = broadcast.currentItemId;
		if (!itemId) return;
		const item = broadcast.items.find((entry) => entry.id === itemId);
		if (!item) return;
		hostItemResumePositions.set(
			itemId,
			Math.max(
				0,
				Math.min(item.durationSeconds, computeLiveOffset(broadcast, clockSkew, Date.now()))
			)
		);
	}

	async function hostEndBroadcast(): Promise<boolean> {
		return hostAction('end');
	}

	async function hostSwitchItem(itemId: string): Promise<boolean> {
		if (!canManage || !broadcast.hostUserId || kind !== 'live') return false;
		if (itemId === broadcast.currentItemId) return true;
		rememberHostItemPosition();
		const resumePosition = hostItemResumePositions.get(itemId) ?? 0;
		const ok = await hostAction('switchItem', {
			itemId,
			positionSeconds: resumePosition,
			playing: true
		});
		if (!ok) return false;
		syncLiveAudioToCurrentItem({ forcePlay: true, startIfMissing: true });
		return true;
	}

	async function hostSeekLiveProgramTime(
		programSeconds: number,
		previousProgramTimeOverride?: number
	): Promise<boolean> {
		if (kind !== 'live' || !isHostController || !broadcast.hostUserId) return false;
		const previousProgramTime = previousProgramTimeOverride ?? pageTimelineTime;
		const target = resolveBroadcastLiveProgramSeek(broadcast, programSeconds);
		if (!target) return false;
		const wasPlaying = isCurrentBroadcast ? audioStore.isPlaying : broadcast.playbackPlaying;
		rememberHostItemPosition();
		const ok = await hostAction('switchItem', {
			itemId: target.itemId,
			positionSeconds: target.audioPositionSeconds,
			playing: wasPlaying
		});
		if (!ok) return false;
		if (Math.abs(target.programTimeSeconds - previousProgramTime) > 10) {
			audioStore.rememberProgramSeek(previousProgramTime);
		}
		hostItemResumePositions.set(target.itemId, target.audioPositionSeconds);
		if (isCurrentBroadcast && loadedBroadcastItemMatches()) {
			audioStore.seek(broadcast.playbackPositionSeconds ?? target.audioPositionSeconds, false);
			if (wasPlaying) {
				if (!audioStore.isPlaying) audioStore.play();
			} else if (audioStore.isPlaying) {
				audioStore.pause();
			}
		} else {
			syncLiveAudioToCurrentItem({ forcePlay: wasPlaying, startIfMissing: wasPlaying });
		}
		return true;
	}

	async function undoHostLiveSeek(): Promise<void> {
		if (kind !== 'live' || !isHostController) return;
		const ok = await hostAction('undoSeek');
		if (!ok) return;
		const wasPlaying = Boolean(broadcast.playbackPlaying);
		if (isCurrentBroadcast && loadedBroadcastItemMatches()) {
			audioStore.seek(broadcast.playbackPositionSeconds ?? 0, false);
			if (wasPlaying) {
				if (!audioStore.isPlaying) audioStore.play();
			} else if (audioStore.isPlaying) {
				audioStore.pause();
			}
		} else {
			syncLiveAudioToCurrentItem({ forcePlay: wasPlaying, startIfMissing: wasPlaying });
			if (!wasPlaying) audioStore.pause();
		}
	}

	async function hostAddProgramItems(chapterIds: string[]): Promise<boolean> {
		if (!canManage || kind !== 'live') return false;
		return hostAction('addItems', { chapterIds });
	}

	async function hostRemoveProgramItem(itemId: string): Promise<boolean> {
		if (!canManage || kind !== 'live') return false;
		const ok = await hostAction('removeItem', { itemId });
		if (ok) hostItemResumePositions.delete(itemId);
		return ok;
	}

	async function hostReorderProgramItems(itemIds: string[]): Promise<boolean> {
		if (!canManage || kind !== 'live') return false;
		return hostAction('reorderItems', { itemIds });
	}

	async function deleteChatMessage(messageId: string) {
		if (isBroadcastChatReadOnly(kind)) return;
		const res = await fetch('/api/broadcasts/' + broadcast.id + '/messages/' + messageId, {
			method: 'DELETE'
		});
		if (res.ok) {
			messages = messages.filter((message) => message.id !== messageId);
			if (pinnedMessage?.id === messageId) pinnedMessage = null;
		}
	}

	async function deleteChatMessages(ids: string[]): Promise<boolean> {
		if (ids.length === 0) return true;
		if (isBroadcastChatReadOnly(kind)) return false;
		const results = await Promise.all(
			ids.map(async (id) => {
				try {
					const res = await fetch('/api/broadcasts/' + broadcast.id + '/messages/' + id, {
						method: 'DELETE'
					});
					return res.ok ? id : null;
				} catch {
					return null;
				}
			})
		);
		const deleted = new Set(results.filter((id): id is string => Boolean(id)));
		if (deleted.size > 0) {
			messages = messages.filter((message) => !deleted.has(message.id));
			if (pinnedMessage && deleted.has(pinnedMessage.id)) pinnedMessage = null;
		}
		return deleted.size === ids.length;
	}

	async function purgeUserMessages(userId: string): Promise<boolean> {
		if (isBroadcastChatReadOnly(kind)) return false;
		const ok = await hostAction('purgeUser', { targetUserId: userId });
		if (ok) {
			messages = messages.filter((message) => message.userId !== userId);
			if (pinnedMessage && messages.every((message) => message.id !== pinnedMessage?.id)) {
				pinnedMessage = null;
			}
		}
		return ok;
	}

	async function heartbeat(broadcastId: string, signal: AbortSignal) {
		try {
			const res = await fetch('/api/broadcasts/' + broadcastId + '/heartbeat', {
				method: 'POST',
				signal
			});
			if (res.ok && !signal.aborted && broadcast.id === broadcastId) {
				const payload = await res.json();
				listeners = payload.listeners;
				participants = Array.isArray(payload.participants) ? payload.participants : participants;
				updateClock(payload.serverNow);
			}
		} catch {
			// Ignore transient network errors.
		}
	}

	async function sendMessage(event: SubmitEvent) {
		event.preventDefault();
		if (editingMessageId) {
			if (sending) return;
			const editedText = chatText.trim();
			if (!editedText) {
				chatError = strings.broadcasts.chatEnterMessage;
				return;
			}
			if ([...editedText].length > MAX_CHAT) {
				chatError = strings.broadcasts.chatTooLong;
				return;
			}
			sending = true;
			clearChatError();
			try {
				const ok = await editChatMessage(editingMessageId, editedText);
				if (ok) {
					editingMessageId = null;
					chatText = '';
					mentionMode = null;
					mentionSource = null;
					mentionQuery = '';
				}
			} finally {
				sending = false;
			}
			return;
		}
		if (myMute) return;
		if (!canManage && slowModeWaitSeconds > 0) {
			chatError = strings.broadcasts.chatSlowModeWait(slowModeWaitSeconds);
			return;
		}
		clearChatError();
		const text = chatText.trim();
		const body = [text, pendingLink].filter(Boolean).join(' ').trim();
		if (!body && pendingIllustrations.length === 0 && pendingMoments.length === 0) {
			chatError = strings.broadcasts.chatEnterMessage;
			return;
		}
		if ([...body].length > MAX_CHAT) {
			chatError = strings.broadcasts.chatTooLong;
			return;
		}
		const messageBody =
			body ||
			(pendingIllustrations.length > 0 && pendingMoments.length > 0
				? strings.broadcasts.chatAttachmentsPlaceholderBody
				: pendingMoments.length > 0
					? strings.broadcasts.chatMomentsPlaceholderBody
					: strings.broadcasts.chatIllustrationsPlaceholderBody);
		const link = linkFromText(messageBody);
		if (link && !isAllowedLink(link)) {
			chatError = '';
			showLinkHint = true;
			return;
		}
		if (sending) return;
		sending = true;
		try {
			const res = await fetch('/api/broadcasts/' + broadcast.id + '/messages', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					body: messageBody,
					replyToId: replyToMessage?.id ?? null,
					illustrationIds: pendingIllustrations.map((image) => image.id),
					momentKeys: pendingMoments.map((moment) => moment.key)
				})
			});
			const payload = await res.json().catch(() => ({}));
			if (!res.ok) {
				if (payload?.error === 'muted' && payload.mute) {
					myMute = payload.mute;
				}
				if (payload?.error === 'slow_mode' && typeof payload.retryAfterSeconds === 'number') {
					slowModeWaitSeconds = Math.max(1, Math.ceil(payload.retryAfterSeconds));
				}
				chatError = payload?.message ?? strings.broadcasts.chatSendFailed;
				showLinkHint = false;
				return;
			}
			slowModeWaitSeconds =
				!canManage && (broadcast.chatSlowModeSeconds ?? 0) > 0
					? (broadcast.chatSlowModeSeconds ?? 0)
					: 0;
			messages = [...messages, payload.message];
			chatText = '';
			mentionTags = [];
			pendingIllustrations = [];
			pendingMoments = [];
			selectedMomentKeys = [];
			mentionMode = null;
			mentionQuery = '';
			pendingLink = null;
			replyToMessage = null;
			pendingPreview = null;
		} catch {
			chatError = strings.broadcasts.chatSendFailed;
		} finally {
			sending = false;
		}
	}

	async function editChatMessage(messageId: string, body: string): Promise<boolean> {
		try {
			const res = await fetch('/api/broadcasts/' + broadcast.id + '/messages/' + messageId, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ body })
			});
			const payload = await res.json().catch(() => ({}));
			if (!res.ok) {
				chatError = payload?.message ?? strings.broadcasts.chatSendFailed;
				return false;
			}
			const updated = payload?.message;
			if (!updated) return false;
			messages = messages.map((message) =>
				message.id === messageId ? { ...message, ...updated } : message
			);
			chatError = '';
			return true;
		} catch {
			chatError = strings.broadcasts.chatSendFailed;
			return false;
		}
	}

	async function sendChatAsset(kind: 'sticker' | 'gif', id: string): Promise<boolean> {
		if (myMute) return false;
		if (!canManage && slowModeWaitSeconds > 0) {
			chatError = strings.broadcasts.chatSlowModeWait(slowModeWaitSeconds);
			return false;
		}
		if (sending) return false;
		clearChatError();
		sending = true;
		try {
			const res = await fetch('/api/broadcasts/' + broadcast.id + '/messages', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					...(kind === 'sticker' ? { stickerId: id } : { gifId: id }),
					replyToId: replyToMessage?.id ?? null
				})
			});
			const payload = await res.json().catch(() => ({}));
			if (!res.ok) {
				if (payload?.error === 'muted' && payload.mute) myMute = payload.mute;
				if (payload?.error === 'slow_mode' && typeof payload.retryAfterSeconds === 'number') {
					slowModeWaitSeconds = Math.max(1, Math.ceil(payload.retryAfterSeconds));
				}
				chatError = payload?.message ?? strings.broadcasts.chatSendFailed;
				return false;
			}
			slowModeWaitSeconds =
				!canManage && (broadcast.chatSlowModeSeconds ?? 0) > 0
					? (broadcast.chatSlowModeSeconds ?? 0)
					: 0;
			messages = [...messages, payload.message];
			replyToMessage = null;
			return true;
		} catch {
			chatError = strings.broadcasts.chatSendFailed;
			return false;
		} finally {
			sending = false;
		}
	}

	async function react(messageId: string, emoji: string) {
		if (myMute) return;
		try {
			const res = await fetch('/api/broadcasts/' + broadcast.id + '/reactions', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ messageId, emoji })
			});
			if (!res.ok) {
				if (res.status === 403) {
					const errPayload = await res.json().catch(() => null);
					if (errPayload?.error === 'muted' && errPayload.mute) {
						myMute = errPayload.mute;
					}
				}
				return;
			}
			const payload = await res.json();
			messages = messages.map((message) =>
				message.id === messageId
					? {
							...message,
							reactions: payload.reactions ?? {},
							myReaction: payload.myReaction ?? null
						}
					: message
			);
		} catch {
			// The next poll restores reaction state.
		}
	}

	function handleExpandedKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && isExpanded) {
			isExpanded = false;
			document.body.classList.remove('broadcast-expanded');
		}
	}

	function toggleExpanded() {
		isExpanded = !isExpanded;
		document.body.classList.toggle('broadcast-expanded', isExpanded);
	}

	function handleAttachOutside(event: PointerEvent) {
		if (!attachMenuOpen) return;
		if (attachMenuEl && !attachMenuEl.contains(event.target as Node)) attachMenuOpen = false;
	}

	onMount(() => {
		const previousOverflow = document.body.style.overflow;
		document.addEventListener('pointerdown', handleAttachOutside);
		const handleOffline = () => {
			void activateOfflineReplaySnapshotIfNeeded();
		};
		window.addEventListener('offline', handleOffline);
		const serverNowMs = new Date(data.serverNow).getTime();
		const cachedPageLooksOld = Number.isFinite(serverNowMs) && Date.now() - serverNowMs > 60_000;
		void activateOfflineReplaySnapshotIfNeeded(cachedPageLooksOld);
		if (kind === 'published' && !isOfflineLike()) {
			if (Number.isFinite(serverNowMs) && Date.now() - serverNowMs < 30_000) {
				void downloads.reconcileBroadcastReplayRevision(broadcast);
			}
		}
		window.scrollTo(0, 0);
		document.body.style.overflow = 'hidden';
		document.body.classList.add('broadcast-page');
		const clockTimer = setInterval(() => {
			const needsClock =
				kind === 'scheduled' || kind === 'live' || slowModeWaitSeconds > 0 || Boolean(myMute);
			if (!needsClock) return;
			nowMs = Date.now();
			if (slowModeWaitSeconds > 0) slowModeWaitSeconds -= 1;
			if (
				myMute &&
				!myMute.untilEnd &&
				myMute.expiresAt &&
				new Date(myMute.expiresAt).getTime() <= nowMs - clockSkew
			) {
				myMute = null;
				if (chatError.startsWith(strings.broadcasts.chatMutePrefix)) {
					chatError = '';
				}
			}
		}, 1000);
		return () => {
			clearInterval(clockTimer);
			if (chatNoticeTimer) clearTimeout(chatNoticeTimer);
			if (autoplayTimer) clearTimeout(autoplayTimer);
			if (autoplayPriming) {
				audioStore.isMuted = autoplayWasMuted;
				htmlAudio.setMuted(autoplayWasMuted);
			}
			window.removeEventListener('offline', handleOffline);
			document.removeEventListener('pointerdown', handleAttachOutside);
			document.body.style.overflow = previousOverflow;
			document.body.classList.remove('broadcast-expanded');
			document.body.classList.remove('broadcast-page');
			document.body.classList.remove('broadcast-chat-collapsed');
		};
	});

	$effect(() => {
		const currentId = data.broadcast.id;
		const canWatch = data.canWatch;
		const initialKind = data.kind;
		untrack(() => {
			if (broadcast.id !== currentId) {
				broadcast = data.broadcast;
				kind = data.kind;
				messages = data.messages as unknown as ChatMessage[];
				participants = data.participants ?? [];
				mentionableUsers = data.mentionableUsers ?? [];
				hasMoreMessages = data.hasMoreMessages ?? false;
				serverNow = new Date(data.serverNow).toISOString();
				clockSkew = Date.now() - new Date(data.serverNow).getTime();
				nowMs = Date.now();
				previousKind = data.kind;
				autoStartRequested = false;
				autoplayConsumed = false;
				autoplayPriming = false;
				if (autoplayTimer) {
					clearTimeout(autoplayTimer);
					autoplayTimer = null;
				}
				listeners = data.listeners ?? 0;
				pinnedMessage = data.pinnedMessage ?? null;
				myMute = data.myMute ?? null;
				mutedUsers = data.mutedUsers ?? [];
				slowModeWaitSeconds = 0;
				purgeTarget = null;
				customLightboxImage = null;
				selectedImageId = null;
				highlightedMessageId = null;
				chatNotice = '';
				if (chatNoticeTimer) {
					clearTimeout(chatNoticeTimer);
					chatNoticeTimer = null;
				}
				savedChatForDownload = false;
				offlineReplayActive = false;
				replayOfflineError = '';
				replayOfflineBusy = false;
				lastNewestMessageId = null;
				replyToMessage = null;
				pendingLink = null;
				pendingPreview = null;
				pendingIllustrations = [];
				chatText = '';
				chatError = '';
				showLinkHint = false;
				mentionTags = [];
				initialLiveSyncedForId = null;
				pendingLiveSeek = null;
				replayCompleted = false;
				hostPlaybackEpoch = 0;
				hostItemResumePositions.clear();
				closeChatOverlays();
			}
		});

		const controller = new AbortController();
		let active = true;
		let pollTimeout: ReturnType<typeof setTimeout> | null = null;
		let heartbeatTimeout: ReturnType<typeof setTimeout> | null = null;
		let leaveSent = false;

		function onUserSeek() {
			if (untrack(() => isHost && isCurrentBroadcast)) {
				hostPlaybackEpoch += 1;
			}
		}

		function onHostPlayback(event: Event) {
			const detail = (
				event as CustomEvent<{
					id?: string;
					playbackPositionSeconds?: number | null;
					playbackUpdatedAt?: string | Date | null;
					playbackPlaying?: boolean;
				}>
			).detail;
			if (!detail || detail.id !== currentId || broadcast.id !== currentId) return;
			hostPlaybackEpoch += 1;
			let nextUpdatedAt = broadcast.playbackUpdatedAt;
			if ('playbackUpdatedAt' in detail) {
				if (detail.playbackUpdatedAt) {
					const parsed = new Date(detail.playbackUpdatedAt);
					nextUpdatedAt = Number.isNaN(parsed.getTime()) ? null : parsed;
				} else {
					nextUpdatedAt = null;
				}
			}
			broadcast = {
				...broadcast,
				playbackPositionSeconds:
					'playbackPositionSeconds' in detail
						? (detail.playbackPositionSeconds ?? null)
						: broadcast.playbackPositionSeconds,
				playbackUpdatedAt: nextUpdatedAt,
				playbackPlaying:
					typeof detail.playbackPlaying === 'boolean'
						? detail.playbackPlaying
						: broadcast.playbackPlaying
			};
		}

		function onReplaySegmentEnded(event: Event) {
			const detail = (event as CustomEvent<{ broadcastId?: string; completed?: boolean }>).detail;
			if (!detail || detail.broadcastId !== currentId || broadcast.id !== currentId) return;
			if (untrack(() => kind) !== 'published') return;
			replayCompleted = Boolean(detail.completed);
		}

		function onProgramPreview(event: Event) {
			const detail = (
				event as CustomEvent<{
					broadcastId?: string;
					programTimeSeconds?: number | null;
				}>
			).detail;
			if (!detail || detail.broadcastId !== currentId || broadcast.id !== currentId) return;
			if (detail.programTimeSeconds === null || detail.programTimeSeconds === undefined) {
				previewProgramTime = null;
				return;
			}
			const next = Number(detail.programTimeSeconds);
			if (!Number.isFinite(next) || untrack(() => kind) !== 'published') return;
			previewProgramTime = Math.max(0, Math.min(next, replayTimeline.programDurationSeconds));
		}

		function onProgramSeek(event: Event) {
			const detail = (
				event as CustomEvent<{
					broadcastId?: string;
					mode?: string;
					programTimeSeconds?: number;
				}>
			).detail;
			if (!detail || detail.broadcastId !== currentId || broadcast.id !== currentId) return;
			const programSeconds = Number(detail.programTimeSeconds);
			if (!Number.isFinite(programSeconds)) return;
			previewProgramTime = null;
			const seekFrom = pendingProgramSeekFrom ?? undefined;
			if (seekFrom !== undefined) {
				window.setTimeout(() => {
					if (pendingProgramSeekFrom === seekFrom) pendingProgramSeekFrom = null;
				}, 800);
			}
			if (detail.mode === 'replay' && untrack(() => kind) === 'published') {
				seekReplayProgramTime(programSeconds, {
					play: audioStore.isPlaying,
					fromUser: true,
					previousProgramTime: seekFrom
				});
			} else if (detail.mode === 'live' && untrack(() => kind) === 'live') {
				void hostSeekLiveProgramTime(programSeconds, seekFrom);
			}
		}

		function onProgramSeekStart(event: Event) {
			const detail = (
				event as CustomEvent<{
					broadcastId?: string;
					mode?: string;
					programTimeSeconds?: number;
				}>
			).detail;
			if (!detail || detail.broadcastId !== currentId || broadcast.id !== currentId) return;
			const value = Number(detail.programTimeSeconds);
			pendingProgramSeekFrom = Number.isFinite(value) ? Math.max(0, value) : null;
		}

		function onUndoProgramSeek(event: Event) {
			const detail = (event as CustomEvent<{ programSeconds?: number }>).detail;
			const programSeconds = Number(detail?.programSeconds);
			if (!Number.isFinite(programSeconds)) return;
			if (audioStore.currentTrack?.broadcastId !== currentId) return;
			if (kind === 'published') {
				const snapshot = replayHistoryUndoSnapshot;
				replayHistoryUndoSnapshot = undefined;
				replayHistoryUndoRequest += 1;
				seekReplayProgramTime(programSeconds, { play: audioStore.isPlaying, fromUndo: true });
				if (snapshot !== undefined) {
					void historyService.restoreReplayHistory(broadcast.id, snapshot);
				}
			} else if (kind === 'live' && untrack(() => isHostController)) {
				void undoHostLiveSeek();
			}
		}

		function sendLeaveBeacon() {
			if (leaveSent || !canWatch) return;
			const currentKind = untrack(() => kind);
			if (currentKind !== 'live' && currentKind !== 'scheduled') return;
			const stillPlaying =
				audioStore.isPlaying && audioStore.currentTrack?.broadcastId === currentId;
			if (stillPlaying) return;
			leaveSent = true;
			try {
				navigator.sendBeacon('/api/broadcasts/' + currentId + '/leave');
			} catch {
				// Best-effort leave notification.
			}
		}

		if (canWatch && (initialKind === 'live' || initialKind === 'published')) {
			void fetch('/api/broadcasts/' + currentId + '/view', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ kind: initialKind === 'published' ? 'replay' : 'live' }),
				signal: controller.signal
			}).catch(() => {});
		}

		function schedulePoll(delay = 2000) {
			if (!active || !canWatch || document.hidden) return;
			if (pollTimeout) clearTimeout(pollTimeout);
			pollTimeout = setTimeout(async () => {
				if (!active || document.hidden) return;
				await poll(currentId, controller.signal);
				schedulePoll(2000);
			}, delay);
		}

		function scheduleHeartbeat(delay = 10_000) {
			if (!active || !canWatch || document.hidden) return;
			if (heartbeatTimeout) clearTimeout(heartbeatTimeout);
			heartbeatTimeout = setTimeout(async () => {
				if (!active || document.hidden) return;
				const currentKind = untrack(() => kind);
				if (currentKind === 'live' || currentKind === 'scheduled' || currentKind === 'published') {
					await heartbeat(currentId, controller.signal);
				}
				scheduleHeartbeat(10_000);
			}, delay);
		}

		function handleVisibilityChange() {
			if (document.hidden) {
				if (pollTimeout) {
					clearTimeout(pollTimeout);
					pollTimeout = null;
				}
				if (heartbeatTimeout) {
					clearTimeout(heartbeatTimeout);
					heartbeatTimeout = null;
				}
				if (canWatch) {
					try {
						navigator.sendBeacon('/api/broadcasts/' + currentId + '/leave');
					} catch {
						// Hidden presence is best-effort.
					}
				}
			} else if (canWatch && active) {
				schedulePoll(0);
				const currentKind = untrack(() => kind);
				if (currentKind === 'live' || currentKind === 'scheduled' || currentKind === 'published') {
					void heartbeat(currentId, controller.signal);
				}
				scheduleHeartbeat(10_000);
			}
		}

		if (canWatch) {
			if (!document.hidden) {
				schedulePoll(2000);
				if (initialKind === 'live' || initialKind === 'scheduled' || initialKind === 'published')
					void heartbeat(currentId, controller.signal);
				scheduleHeartbeat(10_000);
			}
			document.addEventListener('visibilitychange', handleVisibilityChange);
			window.addEventListener('pagehide', sendLeaveBeacon);
		}
		window.addEventListener('audio:user-seek', onUserSeek);
		window.addEventListener('broadcast:host-playback', onHostPlayback);
		window.addEventListener('broadcast:replay-segment-ended', onReplaySegmentEnded);
		window.addEventListener('broadcast:program-preview', onProgramPreview);
		window.addEventListener('broadcast:program-seek', onProgramSeek);
		window.addEventListener('audio:undo-program-seek', onUndoProgramSeek);
		window.addEventListener('broadcast:program-seek-start', onProgramSeekStart);

		return () => {
			active = false;
			controller.abort();
			if (pollTimeout) clearTimeout(pollTimeout);
			if (heartbeatTimeout) clearTimeout(heartbeatTimeout);
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			window.removeEventListener('pagehide', sendLeaveBeacon);
			window.removeEventListener('audio:user-seek', onUserSeek);
			window.removeEventListener('broadcast:host-playback', onHostPlayback);
			window.removeEventListener('broadcast:replay-segment-ended', onReplaySegmentEnded);
			window.removeEventListener('broadcast:program-preview', onProgramPreview);
			window.removeEventListener('broadcast:program-seek', onProgramSeek);
			window.removeEventListener('audio:undo-program-seek', onUndoProgramSeek);
			window.removeEventListener('broadcast:program-seek-start', onProgramSeekStart);
			sendLeaveBeacon();
		};
	});

	async function nudgeBroadcastLive() {
		if (untrack(() => kind) !== 'scheduled') return;
		const controller = new AbortController();
		for (let attempt = 0; attempt < 4; attempt += 1) {
			await poll(broadcast.id, controller.signal);
			if (untrack(() => kind) === 'live') return;
			await new Promise((resolve) => setTimeout(resolve, 1000));
		}
	}

	$effect(() => {
		void nowMs;
		if (kind === 'scheduled' && timeUntilStart <= 0 && !autoStartRequested && broadcast.autoStart) {
			autoStartRequested = true;
			void nudgeBroadcastLive();
		}
	});

	$effect(() => {
		const current = kind;
		if (previousKind === 'scheduled' && current === 'live' && broadcast.audioUrl) {
			startListeningWithAutoplay();
		}
		previousKind = current;
	});

	$effect(() => {
		if (autoplayConsumed) return;
		if (page.url.searchParams.get('autoplay') !== '1') return;
		if ((kind !== 'published' && kind !== 'live') || !broadcast.audioUrl) return;
		autoplayConsumed = true;
		startListening();
	});

	$effect(() => {
		if (autoplayPriming && audioStore.isPlaying) finishAutoplayPriming();
	});
	return {
		get broadcast() {
			return broadcast;
		},
		get programImages() {
			return programImages;
		},
		get broadcastMoments() {
			return broadcastMoments;
		},
		set broadcast(value) {
			broadcast = value;
		},
		get broadcastBookmarksQuery() {
			return broadcastBookmarksQuery;
		},
		get liveHostBookmarks() {
			return liveHostBookmarks;
		},
		set liveHostBookmarks(value) {
			liveHostBookmarks = value;
		},
		get showBroadcastBookmarks() {
			return showBroadcastBookmarks;
		},
		set showBroadcastBookmarks(value) {
			showBroadcastBookmarks = value;
		},
		get sharedClips() {
			return sharedClips;
		},
		get ownClipIds() {
			return ownClipIds;
		},
		get bookmarkStatus() {
			return bookmarkStatus;
		},
		get clipSaveStatus() {
			return clipSaveStatus;
		},
		get bookmarkEditOpen() {
			return bookmarkEditOpen;
		},
		set bookmarkEditOpen(value) {
			bookmarkEditOpen = value;
		},
		get bookmarkEditTarget() {
			return bookmarkEditTarget;
		},
		get editingBookmarkId() {
			return editingBookmarkId;
		},
		set editingBookmarkId(value) {
			editingBookmarkId = value;
		},
		get bookmarkBusy() {
			return bookmarkBusy;
		},
		get kind() {
			return kind;
		},
		get messages() {
			return messages;
		},
		get listeners() {
			return listeners;
		},
		get participants() {
			return participants;
		},
		get support() {
			return support;
		},
		get supportModalOpen() {
			return supportModalOpen;
		},
		set supportModalOpen(value) {
			supportModalOpen = value;
		},
		get supportPayment() {
			return supportPayment;
		},
		get serverNow() {
			return serverNow;
		},
		get clockSkew() {
			return clockSkew;
		},
		get nowMs() {
			return nowMs;
		},
		get chatText() {
			return chatText;
		},
		set chatText(value) {
			chatText = value;
		},
		get chatError() {
			return chatError;
		},
		get showLinkHint() {
			return showLinkHint;
		},
		get pendingLink() {
			return pendingLink;
		},
		get attachMenuOpen() {
			return attachMenuOpen;
		},
		set attachMenuOpen(value) {
			attachMenuOpen = value;
		},
		get attachMenuEl() {
			return attachMenuEl;
		},
		set attachMenuEl(value) {
			attachMenuEl = value;
		},
		get mentionMode() {
			return mentionMode;
		},
		set mentionMode(value) {
			mentionMode = value;
		},
		get mentionQuery() {
			return mentionQuery;
		},
		get mentionActiveIndex() {
			return mentionActiveIndex;
		},
		set mentionActiveIndex(value) {
			mentionActiveIndex = value;
		},
		get mentionSource() {
			return mentionSource;
		},
		get mentionTags() {
			return mentionTags;
		},
		get inputMirrorEl() {
			return inputMirrorEl;
		},
		set inputMirrorEl(value) {
			inputMirrorEl = value;
		},
		get selectedIllustrationIds() {
			return selectedIllustrationIds;
		},
		get pendingIllustrations() {
			return pendingIllustrations;
		},
		get selectedMomentKeys() {
			return selectedMomentKeys;
		},
		get pendingMoments() {
			return pendingMoments;
		},
		get replyToMessage() {
			return replyToMessage;
		},
		get pendingPreview() {
			return pendingPreview;
		},
		get sending() {
			return sending;
		},
		get timingIllustrations() {
			return timingIllustrations;
		},
		set timingIllustrations(value) {
			timingIllustrations = value;
			if (isCurrentBroadcast && audioStore.currentTrack?.broadcastSpoilersHidden !== value) {
				audioStore.updateTrackMetadata({ broadcastSpoilersHidden: value });
			}
		},
		get chatByRecording() {
			return chatByRecording;
		},
		set chatByRecording(value) {
			if (chatByRecording === value) return;
			chatByRecording = value;
			chatViewRevision += 1;
			if (kind === 'published' && broadcast.id) {
				void poll(broadcast.id, new AbortController().signal, { snapshot: true });
			}
		},
		get isLightboxOpen() {
			return isLightboxOpen;
		},
		set isLightboxOpen(value) {
			isLightboxOpen = value;
			if (!value) customLightboxImage = null;
		},
		get lightboxMedia() {
			return lightboxMedia;
		},
		get pinnedMessage() {
			return visiblePinnedMessage;
		},
		get myMute() {
			return myMute;
		},
		get mutedUsers() {
			return mutedUsers;
		},
		get mutedUserIds() {
			return mutedUserIds;
		},
		get slowModeWaitSeconds() {
			return slowModeWaitSeconds;
		},
		get purgeTarget() {
			return purgeTarget;
		},
		get purging() {
			return purging;
		},
		MOBILE_TABS,
		LANDSCAPE_TABS,
		initialMobileTab,
		initialLandscapeTab,
		initialIsHost,
		get desktopTab() {
			return desktopTab;
		},
		get mobileTab() {
			return mobileTab;
		},
		get landscapeTab() {
			return landscapeTab;
		},
		get isExpanded() {
			return isExpanded;
		},
		get hasPlayer() {
			return hasPlayer;
		},
		get isChatCollapsed() {
			return isChatCollapsed;
		},
		get messagesEl() {
			return messagesEl;
		},
		set messagesEl(value) {
			messagesEl = value;
		},
		get chatInputEl() {
			return chatInputEl;
		},
		set chatInputEl(value) {
			chatInputEl = value;
		},
		get hasMoreMessages() {
			return hasMoreMessages;
		},
		get loadingOlder() {
			return loadingOlder;
		},
		get highlightedMessageId() {
			return highlightedMessageId;
		},
		get chatNotice() {
			return chatNotice;
		},
		downloads,
		get downloadKey() {
			return downloadKey;
		},
		get replayOffline() {
			return replayOffline;
		},
		get offlineReplayActive() {
			return offlineReplayActive;
		},
		get replaySnapshot() {
			return replaySnapshot;
		},
		get replayDownload() {
			return replayDownload;
		},
		downloadReplayOffline,
		updateReplayOffline,
		resumeReplayOffline,
		cancelReplayOffline,
		deleteReplayOffline,
		get filteredParticipants() {
			return filteredParticipants;
		},
		get knownMentionNames() {
			return knownMentionNames;
		},
		get mentionPattern() {
			return mentionPattern;
		},
		get currentTime() {
			return currentTime;
		},
		get isCurrentBroadcast() {
			return isCurrentBroadcast;
		},
		get liveOffset() {
			return liveOffset;
		},
		CHAT_EARLY_OPEN_MS,
		get timeUntilStart() {
			return timeUntilStart;
		},
		get chatOpen() {
			return chatOpen;
		},
		get scheduledAtLabel() {
			return scheduledAtLabel;
		},
		get countdownLabel() {
			return countdownLabel;
		},
		get pageTimelineTime() {
			return pageTimelineTime;
		},
		get currentProgramItemId() {
			return currentProgramItemId;
		},
		get replayCompleted() {
			return replayCompleted;
		},
		get skipReplayPauses() {
			return audioStore.skipReplayPauses;
		},
		setSkipReplayPauses,
		get replayProgramDurationSeconds() {
			return replayTimeline.programDurationSeconds;
		},
		get replaySegments() {
			return replayTimeline.segments;
		},
		get canZoom() {
			return canZoom;
		},
		get isHost() {
			return isHost;
		},
		get canManage() {
			return canManage;
		},
		get displayedBookmarks() {
			return displayedBookmarks;
		},
		get forcedImage() {
			return forcedImage;
		},
		get listenerWasPlaying() {
			return listenerWasPlaying;
		},
		get currentImage() {
			return currentImage;
		},
		get visibleMessages() {
			return visibleMessages;
		},
		get mentionUnreadCount() {
			return mentionUnreadCount;
		},
		get mentionUnreadIds() {
			return mentionUnreadIds;
		},
		markMentionRead,
		get selectedImageId() {
			return selectedImageId;
		},
		set selectedImageId(value) {
			selectedImageId = value;
		},
		get previewImage() {
			return previewImage;
		},
		get newestMessages() {
			return newestMessages;
		},
		get currentUserId() {
			return currentUserId;
		},
		MAX_CHAT,
		ALLOWED_LINK_HOSTS,
		openTelegramDonate,
		openCryptoDonate,
		updateTabQuery,
		closeChatOverlays,
		setMobileTab,
		setDesktopTab,
		collapseChat,
		showChat,
		setLandscapeTab,
		openDonatePicker,
		normalizeMobileTab,
		normalizeLandscapeTab,
		normalizeDesktopTab,
		syncInputScroll,
		isIllustrationRevealed,
		selectImage,
		bookmarkClipKey,
		sharedClipLookupKey,
		sharedClipFor,
		bookmarkClipId,
		saveSharedClip,
		isOwnSharedClip,
		loadSharedClips,
		seekBookmark,
		copyBookmarkLink,
		shareBookmark,
		toggleBookmarkPublic,
		editBookmark,
		saveBookmarkEdit,
		removeBookmark,
		loadOlderMessages,
		isAllowedLink,
		setReplyTo,
		clearReplyTo,
		loadPendingPreview,
		handleChatScroll,
		scrollToMessage,
		clearChatError,
		attachPastedLink,
		removePendingLink,
		updateMentionState,
		insertUserMention,
		removeMentionTag,
		openUserPicker,
		openIllustrationPicker,
		toggleIllustrationTag,
		cancelIllustrationPicker,
		confirmIllustrationTags,
		removePendingIllustration,
		openMomentPicker,
		toggleMomentKey,
		cancelMomentPicker,
		confirmMomentTags,
		removePendingMoment,
		cycleMention,
		chooseActiveMention,
		handleChatKeydown,
		handleChatInput,
		insertChatEmoji,
		formatCountdown,
		finishAutoplayPriming,
		startListeningWithAutoplay,
		updateClock,
		startListening,
		seekReplayProgramTime,
		poll,
		hostAction,
		hostSetChat,
		hostSetAutoStart,
		hostSetPlaybackRate,
		hostSetSlowMode,
		hostPinMessage,
		hostMuteUser,
		hostUnmuteUser,
		requestPurgeUser,
		cancelPurgeUser,
		confirmPurgeUser,
		openPreviewLightbox,
		openChatImageLightbox,
		hostStartBroadcast,
		hostEndBroadcast,
		hostSwitchItem,
		hostAddProgramItems,
		hostRemoveProgramItem,
		hostReorderProgramItems,
		deleteChatMessage,
		deleteChatMessages,
		editChatMessage,
		startEditingMessage,
		cancelEditingMessage,
		get editingMessageId() {
			return editingMessageId;
		},
		purgeUserMessages,
		heartbeat,
		sendMessage,
		sendChatAsset,
		react,
		handleExpandedKeydown,
		toggleExpanded,
		handleAttachOutside,
		nudgeBroadcastLive
	};
}
