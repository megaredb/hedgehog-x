<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { audioStore } from '$lib/audio-store.svelte';
	import * as AudioPlayer from '$lib/components/ui/audio/player/index.js';
	import * as Drawer from '$lib/components/ui/drawer/index.js';
	import BookmarkEditorModal, {
		type BookmarkEditorTarget,
		type BookmarkSavePayload
	} from '$lib/components/bookmarks/BookmarkEditorModal.svelte';
	import MomentSubmissionModal from '$lib/components/moments/MomentSubmissionModal.svelte';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import MarqueeText from '$lib/components/ui/MarqueeText.svelte';
	import { db } from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import { audioVersionKey, broadcastProgressKey, normalizeVersionId } from '$lib/audio-version';
	import { bookmarkService } from '$lib/client/services/bookmarkService';
	import { forceOffline } from '$lib/client/force-offline.svelte';
	import { isMomentSpoilerLocked } from '$lib/moments/spoilers';
	import { readBroadcastReplayTrackMeta } from '$lib/broadcasts/replay';
	import { bookmarkMatchesBroadcastItem } from '$lib/broadcasts/bookmarks';
	import type { BroadcastProgressMarker } from '$lib/broadcasts/progress-markers';
	import type { BroadcastProgramMoment } from '$lib/broadcasts/moments';
	import { broadcastProgramBarTime, readBroadcastProgramBar } from '$lib/broadcasts/program-bar';
	import BroadcastProgramSeekBar from '$lib/components/audio/BroadcastProgramSeekBar.svelte';
	import BroadcastReplayPausePrompt from '$lib/components/broadcasts/BroadcastReplayPausePrompt.svelte';
	import { strings } from '$lib/constants/strings';
	import { formatPlaybackRate } from '$lib/settings/values';
	import { cn } from '$lib/utils';
	import { formatDuration } from '$lib/utils/time';
	import {
		Bookmark as BookmarkIcon,
		ChevronDown,
		Clock,
		Eye,
		ListMusic,
		Lock,
		RotateCcw,
		X
	} from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { fly } from 'svelte/transition';

	let isDrawerOpen = $state(false);
	let drawerScrollY = 0;

	function handleDrawerOpenChange(next: boolean) {
		if (next) {
			drawerScrollY = window.scrollY;
			return;
		}
		isSpeedMenuOpen = false;
		isMomentsPanelOpen = false;
		requestAnimationFrame(() => window.scrollTo({ top: drawerScrollY, behavior: 'auto' }));
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		const media = window.matchMedia('(min-width: 768px)');
		const closeOnDesktop = () => {
			if (media.matches) isDrawerOpen = false;
		};
		closeOnDesktop();
		media.addEventListener('change', closeOnDesktop);
		return () => media.removeEventListener('change', closeOnDesktop);
	});
	const isLiveBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastLive));
	const isBroadcast = $derived(Boolean(audioStore.currentTrack?.broadcastId));
	// Shared clips drive the page's own mini-player; do not stack the full global
	// bar over it. Leaving the clip page brings the bar back for the same track.
	const hideClipPreviewBar = $derived(
		audioStore.currentTrack?.clipPreview === true &&
			/^\/bookmarks\/[^/]+\/?$/.test(page.url.pathname)
	);
	let mostReplayedBuckets = $state<number[] | null>(null);
	const mostReplayedChapterKey = $derived.by(() => {
		const track = audioStore.currentTrack;
		if (
			!track ||
			track.broadcastId ||
			track.broadcastLive ||
			typeof track.id !== 'string' ||
			!track.id
		) {
			return null;
		}
		return track.id + '::' + normalizeVersionId(track.versionId);
	});

	$effect(() => {
		const key = mostReplayedChapterKey;
		if (!key) {
			mostReplayedBuckets = null;
			return;
		}
		const separator = key.lastIndexOf('::');
		const chapterId = key.slice(0, separator);
		const versionId = key.slice(separator + 2);
		const controller = new AbortController();
		mostReplayedBuckets = null;
		void fetch(
			'/api/chapters/' +
				encodeURIComponent(chapterId) +
				'/most-replayed?versionId=' +
				encodeURIComponent(versionId),
			{ signal: controller.signal }
		)
			.then(async (response) => {
				if (!response.ok) return null;
				return (await response.json()) as { buckets?: unknown };
			})
			.then((payload) => {
				if (controller.signal.aborted) return;
				const buckets = payload?.buckets;
				mostReplayedBuckets =
					Array.isArray(buckets) &&
					buckets.length === 100 &&
					buckets.every((value) => typeof value === 'number' && Number.isFinite(value))
						? (buckets as number[])
						: null;
			})
			.catch(() => {});
		return () => controller.abort();
	});
	const isBroadcastHost = $derived(
		isLiveBroadcast && Boolean(audioStore.currentTrack?.broadcastHost)
	);
	const programBar = $derived(readBroadcastProgramBar(audioStore.currentTrack));
	const hasProgramBar = $derived(Boolean(programBar));
	const programMarkers = $derived.by<BroadcastProgressMarker[]>(() => {
		const raw = audioStore.currentTrack?.broadcastProgressMarkers;
		return Array.isArray(raw) ? (raw as BroadcastProgressMarker[]) : [];
	});
	const broadcastProgramMoments = $derived.by<BroadcastProgramMoment[]>(() => {
		const raw = audioStore.currentTrack?.broadcastProgramMoments;
		return Array.isArray(raw) ? (raw as BroadcastProgramMoment[]) : [];
	});
	const isCommunityBroadcast = $derived(audioStore.currentTrack?.broadcastIsCommunity === true);
	const programTime = $derived.by(() => {
		const bar = programBar;
		const track = audioStore.currentTrack;
		if (!bar || !track) return 0;
		if (bar.mode === 'replay') {
			const replayGap = audioStore.replayGap;
			if (replayGap && replayGap.broadcastId === bar.broadcastId) {
				return Math.max(
					0,
					Math.min(
						bar.programDurationSeconds,
						replayGap.programEndSeconds - replayGap.remainingSeconds
					)
				);
			}
			const meta = readBroadcastReplayTrackMeta(track);
			return broadcastProgramBarTime(bar, audioStore.currentTime, { replayMeta: meta });
		}
		return broadcastProgramBarTime(bar, audioStore.currentTime, {
			itemId: typeof track.broadcastItemId === 'string' ? track.broadcastItemId : null
		});
	});
	const programDuration = $derived(programBar?.programDurationSeconds ?? 0);

	let showChapterTime = $state(false);
	const programBarKey = $derived(
		programBar ? `${programBar.broadcastId}:${programBar.mode}` : null
	);
	let lastProgramBarKey: string | null = null;

	$effect(() => {
		const key = programBarKey;
		if (key === lastProgramBarKey) return;
		lastProgramBarKey = key;
		showChapterTime = false;
	});

	function toggleTimeDisplay() {
		if (!hasProgramBar) return;
		showChapterTime = !showChapterTime;
	}

	function handleProgramBarPreview(programSeconds: number | null) {
		const bar = programBar;
		if (!bar) return;
		window.dispatchEvent(
			new CustomEvent('broadcast:program-preview', {
				detail: {
					broadcastId: bar.broadcastId,
					mode: bar.mode,
					programTimeSeconds: programSeconds
				}
			})
		);
	}

	function handleProgramBarSeek(programSeconds: number) {
		const bar = programBar;
		const track = audioStore.currentTrack;
		if (!bar || !track || !bar.canSeek || typeof window === 'undefined') return;
		const broadcastId = String(track.broadcastId ?? bar.broadcastId);
		window.dispatchEvent(
			new CustomEvent('broadcast:program-seek', {
				detail: { broadcastId, mode: bar.mode, programTimeSeconds: programSeconds }
			})
		);
		if (bar.mode !== 'replay' || page.url.pathname === '/broadcasts/' + broadcastId) return;
		// Outside the broadcast page the page-controller is absent: at least allow a local seek
		// inside the currently loaded replay segment.
		const meta = readBroadcastReplayTrackMeta(track);
		if (!meta) {
			audioStore.seek(programSeconds, false);
			return;
		}
		const segment = (bar.segments ?? []).find((candidate) => candidate.id === meta.segmentId);
		if (!segment) return;
		const audioPosition = Math.max(
			segment.audioStartSeconds,
			Math.min(
				segment.audioEndSeconds,
				segment.audioStartSeconds +
					(programSeconds - segment.programStartSeconds) * segment.playbackRate
			)
		);
		audioStore.seek(audioPosition, false);
	}

	async function postHostPlayback(playing: boolean, position?: number) {
		const id = audioStore.currentTrack?.broadcastId;
		if (!isBroadcastHost || typeof id !== 'string') return;
		const targetPosition =
			typeof position === 'number' && Number.isFinite(position) ? position : audioStore.currentTime;
		const clockSkewMs =
			typeof audioStore.currentTrack?.clockSkewMs === 'number' &&
			Number.isFinite(audioStore.currentTrack.clockSkewMs)
				? audioStore.currentTrack.clockSkewMs
				: 0;
		audioStore.updateTrackMetadata({
			broadcastPlaybackPosition: targetPosition,
			broadcastPlaybackUpdatedAt: Date.now() - clockSkewMs,
			broadcastPlaybackPlaying: playing
		});
		try {
			const res = await fetch('/api/broadcasts/' + id + '/host', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				keepalive: true,
				body: JSON.stringify({
					action: 'seek',
					positionSeconds: targetPosition,
					playing
				})
			});
			if (res.ok && typeof window !== 'undefined') {
				const payload = (await res.json().catch(() => null)) as {
					broadcast?: {
						id?: string;
						playbackPositionSeconds?: number | null;
						playbackUpdatedAt?: string | null;
						playbackPlaying?: boolean;
					};
				} | null;
				if (payload?.broadcast) {
					window.dispatchEvent(
						new CustomEvent('broadcast:host-playback', { detail: payload.broadcast })
					);
				}
			}
		} catch {
			// Best effort: the next poll will reconcile the listener side.
		}
	}

	let hostWasPlaying: boolean | null = null;
	$effect(() => {
		const playing = audioStore.isPlaying;
		if (!isBroadcastHost) {
			hostWasPlaying = null;
			return;
		}
		if (hostWasPlaying === null) {
			hostWasPlaying = playing;
			return;
		}
		if (hostWasPlaying !== playing) {
			hostWasPlaying = playing;
			void postHostPlayback(
				playing,
				untrack(() => audioStore.currentTime)
			);
		}
	});

	let hostSeekTimer: ReturnType<typeof setTimeout> | null = null;
	let pendingHostSeek: number | null = null;
	$effect(() => {
		if (typeof window === 'undefined') return;
		const flushPendingSeek = () => {
			if (hostSeekTimer) {
				clearTimeout(hostSeekTimer);
				hostSeekTimer = null;
			}
			if (pendingHostSeek === null || !isBroadcastHost) return;
			const target = pendingHostSeek;
			pendingHostSeek = null;
			void postHostPlayback(audioStore.isPlaying, target);
		};
		const onSeek = (event: Event) => {
			if (!isBroadcastHost) return;
			const time = (event as CustomEvent<{ time?: number }>).detail?.time;
			if (typeof time !== 'number' || !Number.isFinite(time)) return;
			pendingHostSeek = time;
			if (hostSeekTimer) clearTimeout(hostSeekTimer);
			hostSeekTimer = setTimeout(flushPendingSeek, 120);
		};
		window.addEventListener('audio:user-seek', onSeek);
		window.addEventListener('pagehide', flushPendingSeek);
		return () => {
			window.removeEventListener('audio:user-seek', onSeek);
			window.removeEventListener('pagehide', flushPendingSeek);
			if (hostSeekTimer) {
				clearTimeout(hostSeekTimer);
				hostSeekTimer = null;
			}
		};
	});
	const playbackSource = $derived(isLiveBroadcast ? 'live' : isBroadcast ? 'replay' : 'regular');
	const hideChapterNavButtons = $derived(Boolean(page.data.hideChapterNavButtons));
	const isBroadcastPage = $derived(
		page.url.pathname === '/broadcasts' || page.url.pathname.startsWith('/broadcasts/')
	);
	const showSourceBadge = $derived(playbackSource !== 'regular' || isBroadcastPage);
	type ScheduledArtwork = { id?: string; imageUrl: string; showAtSeconds: number };
	type ChapterMomentItem = {
		id: string;
		key?: string;
		chapterId: string;
		versionId: string;
		title: string;
		timestampSeconds: number;
		programTimeSeconds?: number;
		itemId?: string;
		itemTitle?: string;
		volumeTitle?: string;
		bookTitle?: string;
		illustrationId?: string | null;
		imageUrl?: string | null;
		caption?: string | null;
	};
	let fetchedArtworks = $state<ScheduledArtwork[]>([]);
	let fetchedMoments = $state<ChapterMomentItem[]>([]);
	let fetchedMomentsKey = $state('');
	let isMomentsPanelOpen = $state(false);
	let showSpoilerMoments = $state(false);
	let isSubmitMomentModalOpen = $state(false);
	const canSubmitTimecodes = $derived(Boolean(page.data.canSubmitTimecodes));

	const scheduledArtworks = $derived.by(() => {
		const raw = audioStore.currentTrack?.illustrations;
		const source = Array.isArray(raw) ? raw : fetchedArtworks;
		return source
			.filter(
				(item): item is ScheduledArtwork =>
					Boolean(item) &&
					typeof item === 'object' &&
					typeof (item as ScheduledArtwork).imageUrl === 'string' &&
					Number.isFinite((item as ScheduledArtwork).showAtSeconds)
			)
			.sort((a, b) => a.showAtSeconds - b.showAtSeconds);
	});
	const activeArtwork = $derived.by(() => {
		const fallback = audioStore.currentTrack?.artwork ?? audioStore.currentTrack?.images?.[0];
		if (!scheduledArtworks.length) return fallback;
		const time = audioStore.currentTime;
		return (
			[...scheduledArtworks].reverse().find((image) => image.showAtSeconds <= time)?.imageUrl ??
			fallback
		);
	});
	const currentChapterId = $derived(String(audioStore.currentTrack?.id ?? ''));
	const currentVersionId = $derived(
		typeof audioStore.currentTrack?.versionId === 'string'
			? audioStore.currentTrack.versionId
			: 'default'
	);
	const currentMomentsKey = $derived(
		currentChapterId ? `${currentChapterId}|${currentVersionId}` : ''
	);

	// Depend only on chapter/version identity (not the whole currentTrack object),
	// so broadcast updateTrackMetadata() calls never abort the in-flight fetch,
	// and always clear previous chapter moments immediately on track switch.
	$effect(() => {
		const chapterId = currentChapterId;
		const versionId = currentVersionId;
		const requestKey = currentMomentsKey;
		fetchedArtworks = [];
		fetchedMoments = [];
		fetchedMomentsKey = '';
		if (!chapterId) return;
		if (typeof navigator !== 'undefined' && (!navigator.onLine || forceOffline.enabled)) {
			return;
		}
		const controller = new AbortController();
		fetch(
			'/api/chapters/' +
				encodeURIComponent(chapterId) +
				'/illustrations?versionId=' +
				encodeURIComponent(versionId),
			{
				signal: controller.signal,
				cache: 'no-store'
			}
		)
			.then((response) => (response.ok ? response.json() : null))
			.then((payload) => {
				if (controller.signal.aborted) return;
				const hasTrackIllustrations = Array.isArray(
					untrack(() => audioStore.currentTrack?.illustrations)
				);
				if (!hasTrackIllustrations && Array.isArray(payload?.illustrations)) {
					fetchedArtworks = payload.illustrations;
				}
				if (Array.isArray(payload?.moments)) {
					fetchedMoments = payload.moments;
					fetchedMomentsKey = requestKey;
				}
			})
			.catch(() => {});
		return () => controller.abort();
	});

	const localMomentsQuery = useDexie(
		() => {
			const chapterId = audioStore.currentTrack?.id;
			if (chapterId === undefined || chapterId === null) return Promise.resolve([]);
			return db.chapterMoments.where('chapterId').equals(String(chapterId)).toArray();
		},
		() => [],
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default'
		]
	);

	const activeProgressQuery = useDexie(
		() => {
			const track = audioStore.currentTrack;
			if (!track?.id) return Promise.resolve(undefined);
			if (track.broadcastId) {
				if (track.broadcastLive) return Promise.resolve(undefined);
				return db.progress.get(broadcastProgressKey(String(track.broadcastId)));
			}
			const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
			return db.progress.get(audioVersionKey(String(track.id), versionId));
		},
		() => undefined,
		() => [
			String(audioStore.currentTrack?.broadcastId ?? ''),
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default',
			Math.floor(audioStore.currentTime / 15)
		]
	);

	const broadcastMomentItems = $derived.by<ChapterMomentItem[]>(() =>
		broadcastProgramMoments
			.map((moment) => ({
				id: moment.id,
				key: moment.key,
				chapterId: moment.chapterId,
				versionId: moment.versionId,
				title: moment.title,
				timestampSeconds: moment.showAtSeconds,
				programTimeSeconds: moment.programTimeSeconds,
				itemId: moment.itemId,
				itemTitle: moment.itemTitle,
				volumeTitle: moment.volumeTitle,
				bookTitle: moment.bookTitle,
				illustrationId: moment.illustrationId,
				imageUrl: moment.imageUrl,
				caption: moment.caption
			}))
			.sort(
				(a, b) =>
					(a.programTimeSeconds ?? 0) - (b.programTimeSeconds ?? 0) || a.id.localeCompare(b.id)
			)
	);
	const activeChapterMoments = $derived.by<ChapterMomentItem[]>(() => {
		if (isBroadcast) return broadcastMomentItems;
		const chapterId = currentChapterId;
		const versionId = currentVersionId;
		if (!chapterId) return [];
		if (fetchedMomentsKey === currentMomentsKey && fetchedMoments.length > 0) {
			return fetchedMoments.filter((m) => m.chapterId === chapterId);
		}
		const rows = localMomentsQuery.data.filter((m) => m.chapterId === chapterId);
		if (!rows.length) return [];
		const versionRows = rows.filter((m) => (m.versionId ?? 'default') === versionId);
		const picked =
			versionRows.length > 0 || versionId === 'default'
				? versionRows
				: rows.filter((m) => (m.versionId ?? 'default') === 'default');
		return [...picked].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
	});
	const hasMomentPanelContent = $derived(activeChapterMoments.length > 0 || isCommunityBroadcast);
	const momentsPanelTitle = $derived(isBroadcast ? 'Моменты эфира' : 'Моменты главы');

	const replayTrackMeta = $derived(readBroadcastReplayTrackMeta(audioStore.currentTrack));
	const isChapterCompletedForMoments = $derived(
		replayTrackMeta ? false : Boolean(activeProgressQuery.data?.isCompleted)
	);
	const reachedMomentSeconds = $derived(
		isBroadcast
			? programTime
			: replayTrackMeta
				? audioStore.currentTime
				: Math.max(audioStore.currentTime, activeProgressQuery.data?.progressSeconds ?? 0)
	);

	const currentChapterMoment = $derived.by<ChapterMomentItem | null>(() => {
		if (!activeChapterMoments.length) return null;
		const time = isBroadcast ? programTime : audioStore.currentTime;
		let current: ChapterMomentItem | null = null;
		for (const moment of activeChapterMoments) {
			const momentTime =
				isBroadcast && moment.programTimeSeconds !== undefined
					? moment.programTimeSeconds
					: moment.timestampSeconds;
			if (momentTime <= time) {
				current = moment;
			} else {
				break;
			}
		}
		return current;
	});

	let lastMomentsTrackKey = '';
	$effect(() => {
		const track = audioStore.currentTrack;
		const key = `${track?.broadcastId ?? ''}|${track?.id ?? ''}|${track?.versionId ?? 'default'}`;
		if (key === lastMomentsTrackKey) return;
		lastMomentsTrackKey = key;
		isMomentsPanelOpen = false;
		showSpoilerMoments =
			track?.broadcastId && typeof track.broadcastSpoilersHidden === 'boolean'
				? !track.broadcastSpoilersHidden
				: false;
	});

	$effect(() => {
		const track = audioStore.currentTrack;
		if (!track?.broadcastId || typeof track.broadcastSpoilersHidden !== 'boolean') return;
		const nextShowAll = !track.broadcastSpoilersHidden;
		if (untrack(() => showSpoilerMoments) !== nextShowAll) {
			showSpoilerMoments = nextShowAll;
		}
	});

	function toggleSpoilerMoments() {
		const nextShowAll = !showSpoilerMoments;
		showSpoilerMoments = nextShowAll;
		if (audioStore.currentTrack?.broadcastId) {
			audioStore.updateTrackMetadata({ broadcastSpoilersHidden: !nextShowAll });
		}
	}

	function formatRateLabel(rate: number): string {
		return formatPlaybackRate(rate);
	}

	function isMomentLocked(moment: ChapterMomentItem): boolean {
		return isMomentSpoilerLocked({
			timestampSeconds:
				isBroadcast && moment.programTimeSeconds !== undefined
					? moment.programTimeSeconds
					: moment.timestampSeconds,
			reachedSeconds: reachedMomentSeconds,
			showAllSpoilers: showSpoilerMoments,
			isChapterCompleted: isChapterCompletedForMoments
		});
	}

	function momentDisplaySeconds(moment: ChapterMomentItem): number {
		return isBroadcast && moment.programTimeSeconds !== undefined
			? moment.programTimeSeconds
			: moment.timestampSeconds;
	}

	function seekToMoment(moment: ChapterMomentItem) {
		if (isBroadcast && moment.programTimeSeconds !== undefined) {
			handleProgramBarSeek(moment.programTimeSeconds);
			if (!isLiveBroadcast && !audioStore.isPlaying) audioStore.play();
			return;
		}
		audioStore.seek(moment.timestampSeconds);
		if (!audioStore.isPlaying) audioStore.play();
	}

	let isBookmarkModalOpen = $state(false);
	let isSpeedMenuOpen = $state(false);
	let bookmarkTarget = $state<BookmarkEditorTarget | null>(null);
	let isSavingBookmark = $state(false);
	let isBookmarkSaved = $state(false);

	const playerBookmarksQuery = useDexie(
		() => {
			const chapterId = audioStore.currentTrack?.id;
			if (chapterId === undefined || chapterId === null) return Promise.resolve([]);
			return db.bookmarks.where('chapterId').equals(String(chapterId)).toArray();
		},
		() => [],
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default'
		]
	);
	const bookmarkMarkers = $derived.by(() => {
		if (audioStore.currentTrack?.broadcastBookmarksVisible === false) return [];
		const duration = audioStore.duration;
		if (!duration) return [];
		const versionId = audioStore.currentTrack?.versionId ?? 'default';
		type RawBookmark = {
			id?: string;
			chapterId?: string | null;
			versionId?: string | null;
			broadcastItemId?: string | null;
			timestampSeconds: number;
			endTimestampSeconds?: number | null;
			note?: string | null;
		};
		function toMarker(bookmark: RawBookmark) {
			return {
				id: bookmark.id ?? String(bookmark.timestampSeconds),
				percent: Math.max(0, Math.min(100, (bookmark.timestampSeconds / duration) * 100)),
				endPercent: bookmark.endTimestampSeconds
					? Math.max(0, Math.min(100, (bookmark.endTimestampSeconds / duration) * 100))
					: undefined,
				note: bookmark.note || formatDuration(bookmark.timestampSeconds)
			};
		}
		const trackChapterId = String(audioStore.currentTrack?.id ?? '');
		const trackItemId =
			typeof audioStore.currentTrack?.broadcastItemId === 'string' &&
			audioStore.currentTrack.broadcastItemId
				? audioStore.currentTrack.broadcastItemId
				: null;
		const broadcastScope = { itemId: trackItemId, chapterId: trackChapterId, versionId };
		const localMarkers = playerBookmarksQuery.data
			.filter((bookmark) => (bookmark.versionId ?? 'default') === versionId)
			.filter((bookmark) => !isBroadcast || bookmarkMatchesBroadcastItem(bookmark, broadcastScope))
			.map(toMarker);
		if (isBroadcastHost) return localMarkers;
		const broadcastRaw = audioStore.currentTrack?.broadcastBookmarks;
		if (isBroadcast && Array.isArray(broadcastRaw)) {
			const rawMarkers = broadcastRaw
				.filter(
					(item): item is RawBookmark =>
						Boolean(item) &&
						typeof item === 'object' &&
						Number.isFinite((item as { timestampSeconds?: number }).timestampSeconds)
				)
				.filter((item) =>
					item.broadcastItemId || item.chapterId
						? bookmarkMatchesBroadcastItem(item, broadcastScope)
						: (item.versionId ?? 'default') === versionId
				)
				.map(toMarker);
			return rawMarkers;
		}
		return localMarkers;
	});

	const combinedSeekMarkers = $derived.by(() => {
		const duration = audioStore.duration;
		const bookmarks = bookmarkMarkers.map((m) => ({ ...m, kind: 'bookmark' as const }));
		if (!duration || !activeChapterMoments.length) return bookmarks;
		const moments = activeChapterMoments
			.filter((m) => m.timestampSeconds >= 0 && m.timestampSeconds <= duration)
			.map((m) => {
				const locked = isMomentLocked(m);
				return {
					id: 'moment-' + m.id,
					percent: Math.max(0, Math.min(100, (m.timestampSeconds / duration) * 100)),
					kind: (m.illustrationId ? 'illustration' : 'moment') as 'illustration' | 'moment',
					note: locked
						? `Спойлер · ${formatDuration(m.timestampSeconds)}`
						: `${m.title} (${formatDuration(m.timestampSeconds)})`
				};
			});
		return [...bookmarks, ...moments];
	});

	function openBookmarkModal() {
		const track = audioStore.currentTrack;
		if (!track) return;
		bookmarkTarget = {
			title: track.title ?? strings.player.chapterFallback,
			subtitle: track.album ?? strings.player.volumeFallback,
			audioUrl: track.url ?? null,
			durationSeconds: audioStore.duration || Number(track.duration ?? 0) || 300,
			initialStart: Math.floor(audioStore.currentTime),
			initialEnd: null,
			initialNote: ''
		};
		isBookmarkSaved = false;
		isBookmarkModalOpen = true;
	}

	async function handleSaveBookmark(payload: BookmarkSavePayload) {
		if (!audioStore.currentTrack) return;
		isSavingBookmark = true;
		try {
			await bookmarkService.addBookmark({
				chapterId: String(audioStore.currentTrack.id),
				versionId:
					typeof audioStore.currentTrack.versionId === 'string'
						? audioStore.currentTrack.versionId
						: 'default',
				timestampSeconds: payload.timestampSeconds,
				endTimestampSeconds: payload.endTimestampSeconds,
				note: payload.note,
				...(typeof audioStore.currentTrack.broadcastId === 'string'
					? {
							broadcastId: audioStore.currentTrack.broadcastId,
							broadcastItemId:
								typeof audioStore.currentTrack.broadcastItemId === 'string'
									? audioStore.currentTrack.broadcastItemId
									: null,
							broadcastTitle:
								typeof audioStore.currentTrack.broadcastTitle === 'string'
									? audioStore.currentTrack.broadcastTitle
									: undefined,
							broadcastBookTitle:
								typeof audioStore.currentTrack.broadcastBookTitle === 'string'
									? audioStore.currentTrack.broadcastBookTitle
									: undefined,
							broadcastVolumeTitle:
								typeof audioStore.currentTrack.broadcastVolumeTitle === 'string'
									? audioStore.currentTrack.broadcastVolumeTitle
									: undefined,
							broadcastCoverUrl:
								typeof audioStore.currentTrack.broadcastCoverUrl === 'string'
									? audioStore.currentTrack.broadcastCoverUrl
									: undefined,
							broadcastHref:
								typeof audioStore.currentTrack.broadcastHref === 'string'
									? audioStore.currentTrack.broadcastHref
									: undefined
						}
					: {})
			});
			isBookmarkSaved = true;
			setTimeout(() => {
				isBookmarkModalOpen = false;
				isBookmarkSaved = false;
			}, 600);
		} finally {
			isSavingBookmark = false;
		}
	}

	onNavigate(() => {
		isDrawerOpen = false;
	});

	const broadcastHref = $derived.by(() => {
		const id = audioStore.currentTrack?.broadcastId;
		return typeof id === 'string' && id ? resolve('/broadcasts/[id]', { id }) : undefined;
	});

	const volumeHref = $derived.by(() => {
		if (broadcastHref) return broadcastHref;
		const t = audioStore.currentTrack;
		if (!t?.bookId || !t?.volumeId) return undefined;
		const targetPath = resolve(`/books/${t.bookId}/${t.volumeId}`);

		if (targetPath === page.url.pathname) return undefined;

		return targetPath;
	});
</script>

{#snippet sourceBadge()}
	{#if showSourceBadge}
		<span
			class="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-xs font-bold tracking-wide {playbackSource ===
			'live'
				? 'bg-red-500/15 text-red-500'
				: playbackSource === 'replay'
					? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
					: 'bg-muted text-muted-foreground'}"
			title={playbackSource === 'regular' ? strings.player.regularChapterTitle : undefined}
			>{playbackSource === 'live'
				? 'LIVE'
				: playbackSource === 'replay'
					? strings.broadcasts.badgeReplayUpper
					: strings.player.badgeChapterUpper}</span
		>
	{/if}
{/snippet}

{#snippet shortBookInfo()}
	<!-- Book info — tapping navigates to the volume page -->
	<div class="flex h-fit max-w-full min-w-0 items-center gap-2">
		{#if volumeHref}
			<a
				href={resolve(volumeHref as '/')}
				class="flex max-w-full min-w-0 items-center gap-2 transition-opacity hover:opacity-80"
			>
				<BlurhashImage
					class="h-10 w-10 shrink-0 rounded-sm border object-cover"
					src={audioStore.currentTrack?.artwork ??
						audioStore.currentTrack?.images?.[0] ??
						'/logo.webp'}
					alt={audioStore.currentTrack?.title ?? strings.player.chapterFallback}
					blurhash={audioStore.currentTrack?.blurhash}
					loading="eager"
				/>
				<div class="flex min-w-0 flex-col">
					<p class="flex min-w-0 items-center gap-1.5 text-sm font-medium">
						<MarqueeText
							class="min-w-0"
							text={audioStore.currentTrack?.title ?? strings.player.chapterFallback}
						/>
						{@render sourceBadge()}
					</p>
					<p class="truncate text-xs text-muted-foreground">
						{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
					</p>
				</div>
			</a>
		{:else}
			<BlurhashImage
				class="h-10 w-10 shrink-0 rounded-sm border object-cover"
				src={audioStore.currentTrack?.artwork ??
					audioStore.currentTrack?.images?.[0] ??
					'/logo.webp'}
				alt={audioStore.currentTrack?.title ?? strings.player.chapterFallback}
				blurhash={audioStore.currentTrack?.blurhash}
				loading="eager"
			/>
			<div class="flex min-w-0 flex-col">
				<p class="flex min-w-0 items-center gap-1.5 text-sm font-medium">
					<MarqueeText
						class="min-w-0"
						text={audioStore.currentTrack?.title ?? strings.player.chapterFallback}
					/>
					{@render sourceBadge()}
				</p>
				<p class="truncate text-xs text-muted-foreground">
					{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
				</p>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet desktopControls()}
	<div class="flex items-center justify-center gap-2 lg:gap-3">
		<AudioPlayer.TimeDisplay
			class="w-12 shrink-0 text-right lg:w-16"
			programTime={hasProgramBar ? programTime : null}
			programDuration={hasProgramBar ? programDuration : null}
			showChapterTime={hasProgramBar && showChapterTime}
			onToggleTime={hasProgramBar ? toggleTimeDisplay : null}
		/>
		<AudioPlayer.ControlGroup class="flex items-center justify-center gap-2 text-center lg:gap-4">
			{#if !isLiveBroadcast || isBroadcastHost}
				{#if !isBroadcast && !hideChapterNavButtons}<AudioPlayer.SkipBack />{/if}
				<AudioPlayer.Rewind />
			{/if}
			<AudioPlayer.Play />
			{#if !isLiveBroadcast || isBroadcastHost}
				<AudioPlayer.FastForward />
				{#if !isBroadcast && !hideChapterNavButtons}<AudioPlayer.SkipForward />{/if}
			{/if}
		</AudioPlayer.ControlGroup>
		<AudioPlayer.TimeDisplay
			class="w-12 shrink-0 text-left lg:w-16"
			programTime={hasProgramBar ? programTime : null}
			programDuration={hasProgramBar ? programDuration : null}
			showChapterTime={hasProgramBar && showChapterTime}
			onToggleTime={hasProgramBar ? toggleTimeDisplay : null}
			remaining
		/>
	</div>
{/snippet}

{#snippet drawerControls()}
	<AudioPlayer.ControlGroup
		class="flex items-center justify-center gap-3 py-1.5 sm:gap-5 max-lg:landscape:gap-2 max-lg:landscape:py-1"
	>
		{#if !isLiveBroadcast || isBroadcastHost}
			{#if !isBroadcast && !hideChapterNavButtons}
				<AudioPlayer.SkipBack
					class="h-11 w-11 rounded-full max-lg:landscape:h-9 max-lg:landscape:w-9 [&_svg]:size-5"
				/>
			{/if}
			<AudioPlayer.Rewind
				class="h-12 w-12 rounded-full max-lg:landscape:h-10 max-lg:landscape:w-10 [&_svg]:size-6 max-lg:landscape:[&_svg]:size-5"
			/>
		{/if}
		<AudioPlayer.Play
			variant="default"
			class="h-14 w-14 rounded-full shadow-md max-lg:landscape:h-12 max-lg:landscape:w-12 [&_svg]:size-6 max-lg:landscape:[&_svg]:size-5"
		/>
		{#if !isLiveBroadcast || isBroadcastHost}
			<AudioPlayer.FastForward
				class="h-12 w-12 rounded-full max-lg:landscape:h-10 max-lg:landscape:w-10 [&_svg]:size-6 max-lg:landscape:[&_svg]:size-5"
			/>
			{#if !isBroadcast && !hideChapterNavButtons}
				<AudioPlayer.SkipForward
					class="h-11 w-11 rounded-full max-lg:landscape:h-9 max-lg:landscape:w-9 [&_svg]:size-5"
				/>
			{/if}
		{/if}
	</AudioPlayer.ControlGroup>
{/snippet}

{#if audioStore.queue.length > 0 && !hideClipPreviewBar}
	<AudioPlayer.Root
		class="global-audio-player sticky bottom-0 z-40 w-full overflow-x-clip rounded-none border-0 bg-background p-0 shadow-[0_0px_6px_0px] shadow-muted/40 md:border"
	>
		{#if audioStore.isError && audioStore.errorMessage}
			<div
				class="absolute inset-x-0 bottom-full z-[100] flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-1.5 text-xs text-destructive backdrop-blur"
				role="alert"
			>
				<span class="min-w-0 flex-1 text-left">{audioStore.errorMessage}</span>
				<button
					type="button"
					class="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold underline underline-offset-2 hover:bg-destructive/10"
					onclick={() => window.dispatchEvent(new CustomEvent('hedgehog:audio-retry'))}
				>
					{strings.player.audioErrorRetry}
				</button>
				<button
					type="button"
					class="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
					aria-label={strings.player.audioErrorDismiss}
					onclick={() => audioStore.setError(null)}
				>
					<X class="size-3.5" />
				</button>
			</div>
		{:else if audioStore.noticeMessage}
			<div
				class="absolute inset-x-0 bottom-full z-[100] flex items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-700 backdrop-blur dark:text-amber-300"
				role="status"
			>
				<span class="min-w-0 truncate">{audioStore.noticeMessage}</span>
				<button
					type="button"
					class="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
					aria-label="Скрыть уведомление"
					onclick={() => audioStore.setNotice(null)}
				>
					<X class="size-3.5" />
				</button>
			</div>
		{/if}
		<!-- Read-only progress for listeners; the host gets the normal seek bar. -->
		{#if programBar}
			<div class="absolute top-0 left-0 z-50 w-full -translate-y-1/2">
				<BroadcastProgramSeekBar
					bar={programBar}
					{programTime}
					markers={programMarkers}
					spoilersHidden={!showSpoilerMoments}
					onSeek={handleProgramBarSeek}
					onPreview={handleProgramBarPreview}
					class="relative z-80 max-md:pointer-events-none"
				/>
			</div>
		{:else if isLiveBroadcast && !isBroadcastHost}
			<div
				class="absolute top-0 left-0 z-50 w-full -translate-y-1/2 overflow-x-clip"
				aria-hidden="true"
			>
				<div class="relative h-1 w-full overflow-hidden bg-muted">
					<div
						class="h-full w-full origin-left bg-primary"
						style="transform: scaleX({Math.max(0, Math.min(100, audioStore.progress)) / 100})"
					></div>
					{#each bookmarkMarkers as marker (marker.id)}
						<span
							class="absolute top-0 h-full w-0.5 -translate-x-1/2 bg-sky-400"
							style="left: {marker.percent}%"
							title={marker.note}
						></span>
					{/each}
				</div>
			</div>
		{:else}
			<div class="absolute top-0 left-0 z-50 w-full -translate-y-1/2">
				<div class="relative w-full">
					<!-- The compact mobile bar is display-only: touch seeking lives in the drawer. -->
					<AudioPlayer.SeekBar
						class="relative z-80 max-md:pointer-events-none"
						markers={combinedSeekMarkers}
						mostReplayed={isBroadcast ? null : mostReplayedBuckets}
					/>
				</div>
			</div>
		{/if}

		<!-- ── Desktop ── -->
		<div class="player-desktop hidden px-4 py-2 md:block">
			<AudioPlayer.ControlBar
				class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3"
			>
				<div class="flex min-w-0 items-center gap-1.5">
					{@render shortBookInfo()}
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<Button
									{...props}
									variant="ghost"
									size="icon"
									class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
									onclick={openBookmarkModal}
									aria-label={strings.player.addBookmark}
								>
									<BookmarkIcon class="h-4 w-4" />
								</Button>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content sideOffset={6} class="z-110">
							{strings.player.addBookmark}
						</Tooltip.Content>
					</Tooltip.Root>
					{#if hasMomentPanelContent}
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										type="button"
										variant={isMomentsPanelOpen ? 'secondary' : 'ghost'}
										size="icon"
										class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
										onclick={() => (isMomentsPanelOpen = !isMomentsPanelOpen)}
										aria-label={`${momentsPanelTitle} (${activeChapterMoments.length})`}
										aria-expanded={isMomentsPanelOpen}
									>
										<ListMusic class="h-4 w-4" />
									</Button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content sideOffset={6} class="z-110">
								{momentsPanelTitle} ({activeChapterMoments.length})
							</Tooltip.Content>
						</Tooltip.Root>
					{/if}
					{#if canSubmitTimecodes}
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										type="button"
										variant="ghost"
										size="icon"
										class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
										onclick={() => (isSubmitMomentModalOpen = true)}
										aria-label="Предложить таймкод"
									>
										<Clock class="h-4 w-4" />
									</Button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content sideOffset={6} class="z-110">Предложить таймкод</Tooltip.Content>
						</Tooltip.Root>
					{/if}
				</div>

				<div class="flex shrink-0 items-center justify-center">
					{@render desktopControls()}
				</div>

				<div class="flex min-w-0 items-center justify-end gap-1.5 lg:gap-2">
					{#if !isLiveBroadcast || isBroadcastHost}
						{#if !isLiveBroadcast}<AudioPlayer.Download />{/if}
						<AudioPlayer.SleepTimer />
						<AudioPlayer.Speed />
					{/if}
					<AudioPlayer.Volume />
				</div>
			</AudioPlayer.ControlBar>
		</div>

		<!-- ── Mobile ── -->
		<div class="player-mobile block pb-[env(safe-area-inset-bottom)] md:hidden">
			<Drawer.Root
				bind:open={isDrawerOpen}
				shouldScaleBackground={false}
				onOpenChange={handleDrawerOpenChange}
			>
				<div class="flex w-full items-center gap-3 px-3 py-2 transition-colors">
					<Drawer.Trigger class="min-w-0 flex-1">
						{#snippet child({ props })}
							<!-- Mini-bar trigger: cover + title open the drawer; Play stays a sibling. -->
							<button
								{...props}
								type="button"
								class={cn(
									'flex min-w-0 flex-1 items-center gap-3 rounded-md text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:bg-muted/50',
									props?.class || ''
								)}
							>
								<span class="sr-only">{strings.player.openPlayerAria}</span>
								<!-- Cover art -->
								<BlurhashImage
									class="h-12 w-12 shrink-0 rounded-md border border-border/40 object-cover shadow-sm"
									src={audioStore.currentTrack?.artwork ??
										audioStore.currentTrack?.images?.[0] ??
										'/logo.webp'}
									alt={audioStore.currentTrack?.title ?? strings.player.chapterFallback}
									blurhash={audioStore.currentTrack?.blurhash}
									loading="eager"
								/>

								<!-- Track info — takes remaining space, truncates -->
								<div class="flex min-w-0 flex-1 flex-col text-left">
									<p class="flex min-w-0 items-center gap-1.5 text-base leading-tight font-medium">
										<MarqueeText
											class="min-w-0"
											text={audioStore.currentTrack?.title ?? strings.player.chapterFallback}
										/>
										{@render sourceBadge()}
									</p>
									<p class="truncate text-sm leading-tight text-muted-foreground">
										{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
									</p>
								</div>
							</button>
						{/snippet}
					</Drawer.Trigger>

					<!-- Only Play button in the mini-bar to prevent overflow -->
					<div class="shrink-0">
						<AudioPlayer.Play />
					</div>
				</div>

				<Drawer.Content
					hideHandle
					class="z-120 overflow-hidden bg-background data-[vaul-drawer-direction=bottom]:mt-0 data-[vaul-drawer-direction=bottom]:h-[var(--app-height,100dvh)] data-[vaul-drawer-direction=bottom]:max-h-[var(--app-height,100dvh)] data-[vaul-drawer-direction=bottom]:rounded-none data-[vaul-drawer-direction=bottom]:border-t-0"
				>
					{#if activeArtwork}
						<div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
							<img
								src={activeArtwork}
								alt=""
								class="h-full w-full scale-125 object-cover opacity-[0.14] blur-3xl select-none dark:opacity-[0.22]"
							/>
							<div
								class="absolute inset-0 bg-linear-to-b from-background/55 via-background/85 to-background"
							></div>
						</div>
					{/if}

					<div
						class="relative z-10 mx-auto flex h-full w-full max-w-120 flex-col px-5 sm:px-8 max-lg:landscape:max-w-4xl max-lg:landscape:px-6"
						style="padding-top: max(env(safe-area-inset-top), 0.5rem); padding-bottom: max(env(safe-area-inset-bottom), 1rem);"
					>
						<!-- Top grab indicator -->
						<div
							class="mx-auto mb-1.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/25 max-lg:landscape:hidden"
							aria-hidden="true"
						></div>

						<!-- Top navigation bar -->
						<Drawer.Header
							class="grid shrink-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 p-0 pb-2 text-center max-lg:landscape:pb-1"
						>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="h-11 w-11 rounded-full text-muted-foreground hover:text-foreground"
								onclick={() => (isDrawerOpen = false)}
								aria-label={strings.player.collapsePlayerAria}
							>
								<ChevronDown class="h-6 w-6" />
							</Button>

							<div class="min-w-0 text-center">
								{#if isMomentsPanelOpen && hasMomentPanelContent}
									<Drawer.Title class="truncate text-sm font-semibold">
										{audioStore.currentTrack?.title ?? strings.player.chapterFallback}
									</Drawer.Title>
									<Drawer.Description class="flex items-center justify-center gap-1.5 text-xs">
										{#if volumeHref}
											<a
												href={resolve(volumeHref as '/')}
												onclick={() => (isDrawerOpen = false)}
												class="truncate text-muted-foreground hover:underline"
											>
												{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
											</a>
										{:else}
											<span class="truncate text-muted-foreground">
												{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
											</span>
										{/if}
										{@render sourceBadge()}
									</Drawer.Description>
								{:else}
									<div class="flex items-center justify-center gap-1.5">
										{#if volumeHref}
											<a
												href={resolve(volumeHref as '/')}
												onclick={() => (isDrawerOpen = false)}
												class="min-w-0 truncate hover:underline"
											>
												<Drawer.Title
													class="truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase"
												>
													{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
												</Drawer.Title>
											</a>
										{:else}
											<Drawer.Title
												class="truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase"
											>
												{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
											</Drawer.Title>
										{/if}
										<span class="shrink-0">{@render sourceBadge()}</span>
									</div>
									<Drawer.Description class="sr-only">
										{audioStore.currentTrack?.title ?? strings.player.chapterFallback}
									</Drawer.Description>
								{/if}
							</div>

							<div class="flex items-center justify-end">
								{#if canSubmitTimecodes}
									<Button
										type="button"
										variant="ghost"
										size="icon"
										class="h-11 w-11 rounded-full text-muted-foreground hover:text-foreground"
										onclick={() => (isSubmitMomentModalOpen = true)}
										aria-label="Предложить таймкод"
									>
										<Clock class="h-5 w-5" />
									</Button>
								{/if}
							</div>
						</Drawer.Header>

						<!-- Main body: vertical flex in portrait, 2-column grid in landscape -->
						<div
							class="flex min-h-0 flex-1 flex-col max-lg:landscape:grid max-lg:landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] max-lg:landscape:items-center max-lg:landscape:gap-6"
						>
							<!-- Flexible center stage: Cover + Info OR Full-height Moments -->
							<div
								class="flex min-h-0 flex-1 flex-col justify-center py-2 max-lg:landscape:h-full max-lg:landscape:py-1"
							>
								{#if isMomentsPanelOpen && hasMomentPanelContent}
									<div
										class="flex min-h-0 flex-1 flex-col rounded-2xl border border-border/60 bg-muted/30 p-3 backdrop-blur-sm"
										role="region"
										aria-label={momentsPanelTitle}
									>
										{@render momentsPanelContent('min-h-0 flex-1')}
									</div>
								{:else}
									<div
										class="flex flex-col items-center justify-center gap-4 max-lg:landscape:gap-2"
									>
										{#if activeArtwork}
											{@const coverSrc = activeArtwork}
											{#if volumeHref}
												<a
													href={resolve(volumeHref as '/')}
													onclick={() => (isDrawerOpen = false)}
													class="block aspect-square w-full max-w-[min(78vw,20rem,calc(var(--app-height,100dvh)*0.38))] max-lg:landscape:max-w-[min(100%,11rem,calc(var(--app-height,100dvh)*0.48))]"
												>
													<BlurhashImage
														class="h-full w-full rounded-2xl border border-border/40 object-cover shadow-2xl"
														src={coverSrc}
														alt={audioStore.currentTrack?.title ?? strings.volume.illustrationsTab}
														blurhash={audioStore.currentTrack?.blurhash}
														loading="eager"
													/>
												</a>
											{:else}
												<BlurhashImage
													class="aspect-square w-full max-w-[min(78vw,20rem,calc(var(--app-height,100dvh)*0.38))] rounded-2xl border border-border/40 object-cover shadow-2xl max-lg:landscape:max-w-[min(100%,11rem,calc(var(--app-height,100dvh)*0.48))]"
													src={coverSrc}
													alt={audioStore.currentTrack?.title ?? strings.volume.illustrationsTab}
													blurhash={audioStore.currentTrack?.blurhash}
													loading="eager"
												/>
											{/if}
										{/if}

										<div class="w-full space-y-1 text-left max-lg:landscape:text-center">
											<p
												class="line-clamp-2 text-lg leading-snug font-bold tracking-tight sm:text-xl max-lg:landscape:line-clamp-1 max-lg:landscape:text-base"
											>
												{audioStore.currentTrack?.title ?? strings.player.chapterFallback}
											</p>
											<p class="truncate text-sm text-muted-foreground max-lg:landscape:text-xs">
												{#if volumeHref}
													<a
														href={resolve(volumeHref as '/')}
														onclick={() => (isDrawerOpen = false)}
														class="hover:underline"
													>
														{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
													</a>
												{:else}
													{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
												{/if}
											</p>
											<!-- Fixed-height slot prevents the centered stage from jumping when moments load. -->
											<div
												class="min-h-[38px] pt-1.5 max-lg:landscape:flex max-lg:landscape:justify-center"
											>
												{#if hasMomentPanelContent}
													{@const activeMomentUnlocked =
														currentChapterMoment && !isMomentLocked(currentChapterMoment)
															? currentChapterMoment
															: null}
													<button
														type="button"
														class="inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border/60 bg-muted/50 px-3 text-xs font-medium text-foreground transition hover:bg-muted"
														onclick={() => {
															isMomentsPanelOpen = true;
															isSpeedMenuOpen = false;
														}}
													>
														<ListMusic class="h-3.5 w-3.5 shrink-0 text-primary" />
														<span class="truncate">
															{activeMomentUnlocked
																? activeMomentUnlocked.title
																: `${momentsPanelTitle} (${activeChapterMoments.length})`}
														</span>
													</button>
												{/if}
											</div>
										</div>
									</div>
								{/if}
							</div>

							<!-- Fixed bottom control deck: zero layout shift -->
							<div class="flex shrink-0 flex-col max-lg:landscape:justify-center">
								<!-- Reserved fixed-height slot for undo-seek pill (never shifts surrounding UI) -->
								<div
									class="relative flex h-10 shrink-0 items-center justify-center max-lg:landscape:h-9"
								>
									{#if !isLiveBroadcast && audioStore.undoSeekAvailable && audioStore.lastSeekFrom !== null}
										<div
											class="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/40 bg-background/95 px-3 py-1 text-xs font-medium shadow-md backdrop-blur-md"
											transition:fly={{ y: 6, duration: 160 }}
										>
											<RotateCcw class="h-3.5 w-3.5 shrink-0 text-primary" />
											<span class="truncate text-muted-foreground">
												{strings.player.undoSeekTo}
												{formatDuration(audioStore.lastSeekFrom)}
											</span>
											<button
												type="button"
												class="shrink-0 cursor-pointer font-semibold text-primary hover:underline"
												onclick={() => audioStore.undoSeek()}
											>
												{strings.player.undoSeek}
											</button>
											<button
												type="button"
												class="shrink-0 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
												onclick={() => audioStore.dismissUndoSeek()}
												aria-label={strings.common.close}
											>
												<X class="h-3.5 w-3.5" />
											</button>
										</div>
									{/if}
								</div>

								<!-- Seek bar + time display -->
								<div class="w-full" data-vaul-no-drag="">
									{#if programBar}
										<div class="relative py-1">
											<BroadcastProgramSeekBar
												bar={programBar}
												{programTime}
												markers={programMarkers}
												spoilersHidden={!showSpoilerMoments}
												onPreview={handleProgramBarPreview}
												onSeek={handleProgramBarSeek}
												class="w-full"
											/>
										</div>
									{:else if isLiveBroadcast && !isBroadcastHost}
										<div class="relative my-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
											<div
												class="h-full w-full origin-left rounded-full bg-primary"
												style="transform: scaleX({Math.max(0, Math.min(100, audioStore.progress)) /
													100})"
											></div>
										</div>
									{:else}
										<div class="relative min-h-[54px]">
											<AudioPlayer.SeekBar
												class="w-full"
												markers={combinedSeekMarkers}
												mostReplayed={isBroadcast ? null : mostReplayedBuckets}
											/>
										</div>
									{/if}
									<div
										class="-mt-1 flex items-center justify-between px-0.5 font-mono text-xs text-muted-foreground tabular-nums"
									>
										<AudioPlayer.TimeDisplay
											class="text-xs tabular-nums"
											programTime={hasProgramBar ? programTime : null}
											programDuration={hasProgramBar ? programDuration : null}
											showChapterTime={hasProgramBar && showChapterTime}
											onToggleTime={hasProgramBar ? toggleTimeDisplay : null}
										/>
										<AudioPlayer.TimeDisplay
											class="text-xs tabular-nums"
											programTime={hasProgramBar ? programTime : null}
											programDuration={hasProgramBar ? programDuration : null}
											showChapterTime={hasProgramBar && showChapterTime}
											onToggleTime={hasProgramBar ? toggleTimeDisplay : null}
											remaining
										/>
									</div>
								</div>

								<!-- Main playback controls -->
								<div class="mt-1">
									{@render drawerControls()}
								</div>

								<!-- Secondary action dock + non-shifting floating speed popover -->
								<div class="relative mt-2 max-lg:landscape:mt-1.5">
									{#if (!isLiveBroadcast || isBroadcastHost) && isSpeedMenuOpen}
										<div
											class="absolute inset-x-0 bottom-full z-30 mb-2 rounded-2xl border border-border/70 bg-popover/95 p-3 shadow-xl backdrop-blur-md"
											transition:fly={{ y: 8, duration: 150 }}
										>
											<div class="mb-2 flex items-center justify-between gap-2">
												<span class="text-xs font-semibold text-foreground">
													{strings.player.speedLabel}
												</span>
												<button
													type="button"
													class="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
													aria-label={strings.common.close}
													onclick={() => (isSpeedMenuOpen = false)}
												>
													<X class="h-3.5 w-3.5" />
												</button>
											</div>
											<div class="grid grid-cols-6 gap-1.5">
												{#each [0.75, 1, 1.25, 1.5, 1.75, 2] as rate (rate)}
													<button
														type="button"
														class="flex min-h-10 cursor-pointer items-center justify-center rounded-xl font-mono text-xs font-medium tabular-nums transition {Math.abs(
															audioStore.playbackRate - rate
														) < 0.01
															? 'bg-primary text-primary-foreground shadow-sm'
															: 'bg-muted/70 text-foreground hover:bg-muted'}"
														onclick={() => {
															audioStore.setPlaybackRate(rate);
															isSpeedMenuOpen = false;
														}}
													>
														{formatRateLabel(rate)}
													</button>
												{/each}
											</div>
										</div>
									{/if}

									<div
										class="flex items-center justify-around gap-1 rounded-2xl border border-border/50 bg-muted/40 px-2 py-1.5 backdrop-blur-sm max-lg:landscape:py-1"
									>
										{#if !isLiveBroadcast || isBroadcastHost}
											<Button
												type="button"
												variant="ghost"
												size="sm"
												class={cn(
													'h-11 min-w-11 rounded-xl px-2.5 font-mono text-xs font-semibold tabular-nums max-lg:landscape:h-9',
													isSpeedMenuOpen || Math.abs(audioStore.playbackRate - 1) > 0.01
														? 'bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary'
														: 'text-muted-foreground hover:text-foreground'
												)}
												onclick={() => {
													isSpeedMenuOpen = !isSpeedMenuOpen;
												}}
												aria-label={strings.player.speedAria(
													Math.round(audioStore.playbackRate * 100)
												)}
												aria-expanded={isSpeedMenuOpen}
											>
												{formatRateLabel(audioStore.playbackRate)}
											</Button>

											<AudioPlayer.SleepTimer
												variant="ghost"
												class="flex min-h-11 min-w-11 rounded-xl text-muted-foreground hover:text-foreground max-lg:landscape:min-h-9 max-lg:landscape:min-w-9"
											/>
										{/if}

										{#if hasMomentPanelContent}
											<Button
												type="button"
												variant="ghost"
												size="sm"
												class={cn(
													'h-11 gap-1.5 rounded-xl px-3 max-lg:landscape:h-9',
													isMomentsPanelOpen
														? 'bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary'
														: 'text-muted-foreground hover:text-foreground'
												)}
												onclick={() => {
													isMomentsPanelOpen = !isMomentsPanelOpen;
													isSpeedMenuOpen = false;
												}}
												aria-label={momentsPanelTitle}
												aria-expanded={isMomentsPanelOpen}
											>
												<ListMusic class="h-4 w-4 shrink-0" />
												<span class="font-mono text-xs font-semibold tabular-nums">
													{activeChapterMoments.length}
												</span>
											</Button>
										{/if}

										<Button
											type="button"
											variant="ghost"
											size="icon"
											class="h-11 w-11 rounded-xl text-muted-foreground hover:text-foreground max-lg:landscape:h-9 max-lg:landscape:w-9"
											onclick={openBookmarkModal}
											aria-label={strings.player.addBookmark}
										>
											<BookmarkIcon class="h-5 w-5" />
										</Button>

										{#if !isLiveBroadcast}
											<AudioPlayer.Download
												variant="ghost"
												class="min-h-11 min-w-11 rounded-xl text-muted-foreground hover:text-foreground max-lg:landscape:min-h-9 max-lg:landscape:min-w-9"
											/>
										{/if}
									</div>
								</div>
							</div>
						</div>
					</div>
				</Drawer.Content>
			</Drawer.Root>
		</div>
	</AudioPlayer.Root>

	{#snippet momentsPanelContent(listClass: string)}
		<div class="mb-2 flex shrink-0 items-center justify-between gap-2">
			<p class="text-xs font-semibold">{momentsPanelTitle} ({activeChapterMoments.length})</p>
			<div class="flex items-center gap-1.5">
				<button
					type="button"
					class="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
					onclick={toggleSpoilerMoments}
				>
					<Eye class="h-3.5 w-3.5" />
					{showSpoilerMoments ? 'Скрыть спойлеры' : 'Показать все'}
				</button>
				<button
					type="button"
					class="cursor-pointer rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
					aria-label={strings.common.close}
					onclick={() => (isMomentsPanelOpen = false)}
				>
					<X class="h-4 w-4" />
				</button>
			</div>
		</div>
		<ul
			class="{listClass} space-y-1.5 overflow-y-auto overscroll-contain pr-1"
			data-vaul-no-drag=""
		>
			{#if activeChapterMoments.length === 0}
				<li
					class="rounded-xl border border-border/40 px-3 py-4 text-center text-[11px] text-muted-foreground"
				>
					Моментов пока нет
				</li>
			{/if}
			{#each activeChapterMoments as moment (moment.key || moment.id)}
				{@const locked = isMomentLocked(moment)}
				{@const isCurrent =
					(currentChapterMoment?.key ?? currentChapterMoment?.id) === (moment.key ?? moment.id)}
				{@const canSeek = !isLiveBroadcast || isBroadcastHost}
				<li>
					<button
						type="button"
						disabled={!canSeek}
						class={cn(
							'flex min-h-10 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition',
							canSeek ? 'cursor-pointer' : 'cursor-default',
							isCurrent
								? 'border-primary/40 bg-primary/10 text-foreground'
								: canSeek
									? 'border-border/40 bg-background/80 hover:bg-muted/60'
									: 'border-border/40 bg-background/80'
						)}
						onclick={() => {
							if (!canSeek) return;
							seekToMoment(moment);
						}}
					>
						<span
							class="flex shrink-0 flex-col items-end gap-0.5 font-mono text-[11px] font-medium text-primary tabular-nums"
						>
							<span>{formatDuration(momentDisplaySeconds(moment))}</span>
							{#if isBroadcast}
								<span class="font-sans text-[9px] font-normal text-muted-foreground">
									{formatDuration(moment.timestampSeconds)} в главе
								</span>
							{/if}
						</span>
						<span class="flex min-w-0 flex-1 flex-col gap-0.5">
							{#if locked}
								<span class="flex items-center gap-1 text-muted-foreground">
									<Lock class="h-3 w-3 shrink-0" />
									<span class="truncate">Спойлер</span>
								</span>
							{:else}
								<span class="truncate font-medium">{moment.title}</span>
							{/if}
							{#if isBroadcast && moment.volumeTitle}
								<span class="truncate text-[10px] text-muted-foreground">
									Том «{moment.volumeTitle}»
								</span>
							{/if}
							{#if isBroadcast && moment.itemTitle}
								<span class="truncate text-[10px] text-muted-foreground">{moment.itemTitle}</span>
							{/if}
						</span>
						{#if moment.illustrationId}
							<span class="h-2 w-2 shrink-0 rounded-full bg-violet-500" title="Иллюстрация"></span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/snippet}

	{#if !isDrawerOpen && isMomentsPanelOpen && hasMomentPanelContent}
		<div
			class="fixed right-3 z-95 hidden w-[min(92vw,360px)] rounded-xl border border-border bg-background/95 p-3 shadow-xl backdrop-blur transition-[bottom] duration-200 md:block {audioStore.undoSeekAvailable &&
			audioStore.lastSeekFrom !== null
				? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]'
				: 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]'}"
			role="region"
			aria-label={momentsPanelTitle}
		>
			{@render momentsPanelContent('max-h-60')}
		</div>
	{/if}

	<!-- Undo seek badge lives outside the player root so it stays clickable
	     above the open drawer overlay. The zero-height sticky wrapper spans the
	     content column (not the viewport), so the badge is centred on the page
	     content regardless of the sidebar width. -->
	{#if !isDrawerOpen && !isLiveBroadcast && audioStore.undoSeekAvailable && audioStore.lastSeekFrom !== null}
		<div
			class="pointer-events-none sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-200 h-0 w-full"
		>
			<div
				class="pointer-events-auto absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-primary/40 bg-background/95 px-3 py-1 text-xs font-medium whitespace-nowrap shadow-lg backdrop-blur-md"
				transition:fly={{ y: 8, duration: 200 }}
			>
				<RotateCcw class="h-3.5 w-3.5 text-primary" />
				<span class="text-muted-foreground"
					>{strings.player.undoSeekTo} {formatDuration(audioStore.lastSeekFrom)}</span
				>
				<button
					type="button"
					class="cursor-pointer font-bold text-primary hover:underline"
					onclick={() => audioStore.undoSeek()}
				>
					{strings.player.undoSeek}
				</button>
				<button
					type="button"
					class="ml-1 cursor-pointer text-muted-foreground hover:text-foreground"
					onclick={() => audioStore.dismissUndoSeek()}
					aria-label={strings.common.close}
				>
					<X class="h-3.5 w-3.5" />
				</button>
			</div>
		</div>
	{/if}
	<BroadcastReplayPausePrompt />
{/if}

<!-- Add Bookmark Dialog with visual timeline -->
<BookmarkEditorModal
	bind:open={isBookmarkModalOpen}
	mode="create"
	target={bookmarkTarget}
	saving={isSavingBookmark}
	saved={isBookmarkSaved}
	onSave={handleSaveBookmark}
	onClose={() => {
		bookmarkTarget = null;
	}}
/>

{#if canSubmitTimecodes && audioStore.currentTrack}
	<MomentSubmissionModal
		bind:open={isSubmitMomentModalOpen}
		chapterId={String(audioStore.currentTrack.id ?? '')}
		volumeId={typeof audioStore.currentTrack.volumeId === 'string'
			? audioStore.currentTrack.volumeId
			: ''}
		versionId={typeof audioStore.currentTrack.versionId === 'string'
			? audioStore.currentTrack.versionId
			: 'default'}
		initialSeconds={audioStore.currentTime}
	/>
{/if}
