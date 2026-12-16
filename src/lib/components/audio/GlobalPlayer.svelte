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
	import { audioVersionKey } from '$lib/audio-version';
	import { bookmarkService } from '$lib/client/services/bookmarkService';
	import { strings } from '$lib/constants/strings';
	import { cn } from '$lib/utils';
	import { formatDuration } from '$lib/utils/time';
	import {
		Bookmark as BookmarkIcon,
		Clock,
		Eye,
		Gauge,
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
	const isBroadcastHost = $derived(
		isLiveBroadcast && Boolean(audioStore.currentTrack?.broadcastHost)
	);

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
	const isBroadcastPage = $derived(
		page.url.pathname === '/broadcasts' || page.url.pathname.startsWith('/broadcasts/')
	);
	const showSourceBadge = $derived(playbackSource !== 'regular' || isBroadcastPage);
	type ScheduledArtwork = { id?: string; imageUrl: string; showAtSeconds: number };
	type ChapterMomentItem = {
		id: string;
		chapterId: string;
		versionId: string;
		title: string;
		timestampSeconds: number;
		illustrationId?: string | null;
		imageUrl?: string | null;
	};
	let fetchedArtworks = $state<ScheduledArtwork[]>([]);
	let fetchedMoments = $state<ChapterMomentItem[]>([]);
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
	const broadcastTicks = $derived.by(() => {
		const duration = audioStore.duration || Number(audioStore.currentTrack?.duration ?? 0);
		if (duration <= 0) return [];
		return scheduledArtworks
			.filter((image) => image.showAtSeconds >= 0 && image.showAtSeconds <= duration)
			.map((image) => (image.showAtSeconds / duration) * 100);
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
	$effect(() => {
		const track = audioStore.currentTrack;
		const chapterId = String(track?.id ?? '');
		const versionId = typeof track?.versionId === 'string' ? track.versionId : 'default';
		if (!chapterId) {
			fetchedArtworks = [];
			fetchedMoments = [];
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
				if (!Array.isArray(track?.illustrations) && Array.isArray(payload?.illustrations)) {
					fetchedArtworks = payload.illustrations;
				}
				if (Array.isArray(payload?.moments)) {
					fetchedMoments = payload.moments;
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
			if (!track?.id || track.broadcastId) return Promise.resolve(undefined);
			const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
			return db.progress.get(audioVersionKey(String(track.id), versionId));
		},
		() => undefined,
		() => [
			String(audioStore.currentTrack?.id ?? ''),
			audioStore.currentTrack?.versionId ?? 'default',
			Math.floor(audioStore.currentTime / 15)
		]
	);

	const activeChapterMoments = $derived.by<ChapterMomentItem[]>(() => {
		const versionId = audioStore.currentTrack?.versionId ?? 'default';
		if (fetchedMoments.length > 0) return fetchedMoments;
		const rows = localMomentsQuery.data;
		if (!rows.length) return [];
		const versionRows = rows.filter((m) => (m.versionId ?? 'default') === versionId);
		const picked =
			versionRows.length > 0 || versionId === 'default'
				? versionRows
				: rows.filter((m) => (m.versionId ?? 'default') === 'default');
		return [...picked].sort((a, b) => a.timestampSeconds - b.timestampSeconds);
	});

	const isChapterCompletedForMoments = $derived(Boolean(activeProgressQuery.data?.isCompleted));
	const reachedMomentSeconds = $derived(
		Math.max(audioStore.currentTime, activeProgressQuery.data?.progressSeconds ?? 0)
	);

	function isMomentLocked(moment: ChapterMomentItem): boolean {
		if (showSpoilerMoments || isBroadcast || isChapterCompletedForMoments) return false;
		if (moment.timestampSeconds <= 0) return reachedMomentSeconds <= 0;
		return moment.timestampSeconds > reachedMomentSeconds;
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
		const localMarkers = playerBookmarksQuery.data
			.filter((bookmark) => (bookmark.versionId ?? 'default') === versionId)
			.map(toMarker);
		if (isBroadcastHost) return localMarkers;
		const broadcastRaw = audioStore.currentTrack?.broadcastBookmarks;
		if (isLiveBroadcast && Array.isArray(broadcastRaw)) {
			const rawMarkers = broadcastRaw
				.filter(
					(item): item is RawBookmark =>
						Boolean(item) &&
						typeof item === 'object' &&
						Number.isFinite((item as { timestampSeconds?: number }).timestampSeconds)
				)
				.map(toMarker);
			if (!isBroadcastHost) return rawMarkers;
			const merged: Record<string, ReturnType<typeof toMarker>> = {};
			for (const marker of [...localMarkers, ...rawMarkers]) merged[marker.id] = marker;
			return Object.values(merged);
		}
		return localMarkers;
	});

	const combinedSeekMarkers = $derived.by(() => {
		const duration = audioStore.duration;
		const bookmarks = bookmarkMarkers.map((m) => ({ ...m, kind: 'bookmark' as const }));
		if (!duration || isLiveBroadcast || !activeChapterMoments.length) return bookmarks;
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
			class="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[8px] font-bold tracking-wide {playbackSource ===
			'live'
				? 'bg-red-500/15 text-red-500'
				: playbackSource === 'replay'
					? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
					: 'bg-muted text-muted-foreground'}"
			title={playbackSource === 'regular' ? strings.player.regularChapterTitle : undefined}
			>{playbackSource === 'live'
				? 'LIVE'
				: playbackSource === 'replay'
					? 'REPLAY'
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
		<AudioPlayer.TimeDisplay class="w-12 shrink-0 text-right lg:w-16" />
		<AudioPlayer.ControlGroup class="flex items-center justify-center gap-2 text-center lg:gap-4">
			{#if !isLiveBroadcast || isBroadcastHost}
				{#if !isBroadcast}<AudioPlayer.SkipBack />{/if}
				<AudioPlayer.Rewind />
			{/if}
			<AudioPlayer.Play />
			{#if !isLiveBroadcast || isBroadcastHost}
				<AudioPlayer.FastForward />
				{#if !isBroadcast}<AudioPlayer.SkipForward />{/if}
			{/if}
		</AudioPlayer.ControlGroup>
		<AudioPlayer.TimeDisplay class="w-12 shrink-0 text-left lg:w-16" remaining />
	</div>
{/snippet}

{#snippet landscapeControls()}
	<div class="flex w-full items-center justify-center gap-1.5">
		<AudioPlayer.TimeDisplay class="w-14 shrink-0 text-right text-xs tabular-nums" />
		<AudioPlayer.ControlGroup class="flex items-center justify-center gap-1.5">
			{#if !isLiveBroadcast || isBroadcastHost}
				{#if !isBroadcast}<AudioPlayer.SkipBack class="h-9 w-9" />{/if}
				<AudioPlayer.Rewind class="h-9 w-9" />
			{/if}
			<AudioPlayer.Play class="h-10 w-10" />
			{#if !isLiveBroadcast || isBroadcastHost}
				<AudioPlayer.FastForward class="h-9 w-9" />
				{#if !isBroadcast}<AudioPlayer.SkipForward class="h-9 w-9" />{/if}
			{/if}
		</AudioPlayer.ControlGroup>
		<AudioPlayer.TimeDisplay class="w-14 shrink-0 text-left text-xs tabular-nums" remaining />
	</div>
{/snippet}

{#snippet drawerControls()}
	<!-- Touch-first controls: times above, 44-48px targets below -->
	<div class="flex w-full flex-col gap-1.5">
		<div class="flex items-center justify-between px-1 text-xs text-muted-foreground tabular-nums">
			<AudioPlayer.TimeDisplay class="text-xs tabular-nums" />
			<AudioPlayer.TimeDisplay class="text-xs tabular-nums" remaining />
		</div>
		<AudioPlayer.ControlGroup class="flex items-center justify-center gap-2 sm:gap-3">
			{#if !isLiveBroadcast || isBroadcastHost}
				{#if !isBroadcast}<AudioPlayer.SkipBack class="h-11 w-11" />{/if}
				<AudioPlayer.Rewind class="h-11 w-11" />
			{/if}
			<AudioPlayer.Play class="h-12 w-12" />
			{#if !isLiveBroadcast || isBroadcastHost}
				<AudioPlayer.FastForward class="h-11 w-11" />
				{#if !isBroadcast}<AudioPlayer.SkipForward class="h-11 w-11" />{/if}
			{/if}
		</AudioPlayer.ControlGroup>
	</div>
{/snippet}

{#if audioStore.queue.length > 0}
	<AudioPlayer.Root
		class="global-audio-player sticky bottom-0 z-40 w-full overflow-x-clip rounded-none border-0 bg-background p-0 shadow-[0_0px_6px_0px] shadow-muted/40 md:border"
	>
		{#if audioStore.noticeMessage}
			<div
				class="flex items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-700 dark:text-amber-300"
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
		{#if isLiveBroadcast && !isBroadcastHost}
			<div
				class="absolute top-0 left-0 z-50 w-full -translate-y-1/2 overflow-x-clip"
				aria-hidden="true"
			>
				<div class="relative h-1 w-full overflow-hidden bg-muted">
					<div
						class="h-full bg-primary transition-[width]"
						style="width: {Math.min(100, audioStore.progress)}%"
					></div>
					{#each broadcastTicks as left, index (index)}
						<span
							class="absolute top-0 h-full w-[3px] -translate-x-1/2 bg-amber-300"
							style="left: {left}%"
							title={strings.player.illustrationTitle}
						></span>
					{/each}
					{#each bookmarkMarkers as marker (marker.id)}
						<span
							class="absolute top-0 h-full w-[2px] -translate-x-1/2 bg-sky-400"
							style="left: {marker.percent}%"
							title={marker.note}
						></span>
					{/each}
				</div>
			</div>
		{:else}
			<div class="absolute top-0 left-0 z-50 w-full -translate-y-1/2 overflow-x-clip">
				<div class="relative w-full">
					<AudioPlayer.SeekBar class="relative z-[80]" markers={combinedSeekMarkers} />
					<div
						class="pointer-events-none absolute inset-x-0 top-1/2 z-[90] h-1 -translate-y-1/2 overflow-hidden"
					>
						{#each broadcastTicks as left, index (index)}
							<span
								class="absolute top-0 h-full w-[3px] -translate-x-1/2 bg-amber-300"
								style="left: {left}%"
								title={strings.player.illustrationTitle}
							></span>
						{/each}
					</div>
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
					{#if !isLiveBroadcast || isBroadcastHost}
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
							<Tooltip.Content sideOffset={6} class="z-[110]">
								{strings.player.addBookmark}
							</Tooltip.Content>
						</Tooltip.Root>
						{#if activeChapterMoments.length > 0 && !isLiveBroadcast}
							<Button
								type="button"
								variant={isMomentsPanelOpen ? 'secondary' : 'ghost'}
								size="sm"
								class="h-7 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
								onclick={() => (isMomentsPanelOpen = !isMomentsPanelOpen)}
								title="Таймкоды и моменты главы"
								aria-label="Моменты главы"
								aria-expanded={isMomentsPanelOpen}
							>
								<ListMusic class="h-3.5 w-3.5" />
								<span class="hidden xl:inline">Моменты ({activeChapterMoments.length})</span>
							</Button>
						{/if}
						{#if canSubmitTimecodes && !isBroadcast}
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
								onclick={() => (isSubmitMomentModalOpen = true)}
								title="Предложить таймкод"
								aria-label="Предложить таймкод"
							>
								<Clock class="h-4 w-4" />
							</Button>
						{/if}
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
				<Drawer.Trigger class="w-full">
					{#snippet child({ props })}
						<!-- Mini-bar: cover + title (tappable → opens drawer) | play button -->
						<div
							{...props}
							class={cn(
								'flex w-full items-center gap-3 px-3 py-2 transition-colors active:bg-muted/50',
								props?.class || ''
							)}
						>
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

							<!-- Only Play button in the mini-bar to prevent overflow -->
							<div
								class="shrink-0"
								role="presentation"
								onclick={(e: MouseEvent) => e.stopPropagation()}
							>
								<AudioPlayer.Play />
							</div>
						</div>
					{/snippet}
				</Drawer.Trigger>

				<Drawer.Content class="z-[120]">
					<div
						class="relative mx-auto flex max-h-full w-full max-w-[36rem] flex-col gap-2 overflow-y-auto overscroll-contain px-5 pt-2 pb-6 sm:gap-4 sm:px-6 max-lg:landscape:max-w-5xl max-lg:landscape:gap-1 max-lg:landscape:px-6 max-lg:landscape:py-3"
						style="padding-top: calc(env(safe-area-inset-top) + 0.5rem); padding-bottom: calc(env(safe-area-inset-bottom) + 2.5rem);"
					>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							class="absolute top-2 right-3 z-20 h-11 w-11 rounded-full text-muted-foreground hover:text-foreground"
							style="top: calc(env(safe-area-inset-top) + 0.25rem);"
							onclick={() => (isDrawerOpen = false)}
							aria-label={strings.player.collapsePlayerAria}
						>
							<X class="h-5 w-5" />
						</Button>
						<!-- Header: real track data from store -->
						<Drawer.Header
							class="p-0 px-11 text-center max-lg:landscape:px-0 max-lg:landscape:pr-12 max-lg:landscape:pl-40 max-lg:landscape:text-left"
						>
							<div
								class="mx-auto flex max-w-full items-start justify-center gap-2 max-lg:landscape:mx-0 max-lg:landscape:justify-start"
							>
								<div class="max-w-full min-w-0">
									{#if volumeHref}
										<a href={resolve(volumeHref as '/')} class="block min-w-0 hover:underline">
											<Drawer.Title class="block max-w-full text-base font-semibold">
												{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
											</Drawer.Title>
										</a>
									{:else}
										<Drawer.Title class="block max-w-full text-base font-semibold">
											{audioStore.currentTrack?.album ?? strings.player.volumeFallback}
										</Drawer.Title>
									{/if}
								</div>
								<span class="mt-1 shrink-0">{@render sourceBadge()}</span>
							</div>
							<Drawer.Description
								class="flex items-center justify-center gap-1.5 text-sm max-lg:landscape:hidden"
							>
								<span>{audioStore.currentTrack?.title ?? strings.player.chapterFallback}</span>
							</Drawer.Description>
						</Drawer.Header>

						<!-- Large cover art — links to volume page -->
						{#if activeArtwork}
							{@const coverSrc = activeArtwork}
							{#if volumeHref}
								<a
									href={resolve(volumeHref as '/')}
									class="mx-auto block max-lg:landscape:absolute max-lg:landscape:top-1/2 max-lg:landscape:left-6 max-lg:landscape:h-32 max-lg:landscape:w-32 max-lg:landscape:-translate-y-1/2"
								>
									<BlurhashImage
										class={cn(
											'rounded-xl border border-border/40 object-cover shadow-lg transition-[width,height] duration-200 max-lg:landscape:h-32 max-lg:landscape:w-32',
											isMomentsPanelOpen
												? 'h-20 w-20 sm:h-28 sm:w-28'
												: 'h-44 w-44 sm:h-64 sm:w-64 [@media(max-height:700px)]:h-36 [@media(max-height:700px)]:w-36'
										)}
										src={coverSrc}
										alt={audioStore.currentTrack?.title ?? strings.volume.illustrationsTab}
										blurhash={audioStore.currentTrack?.blurhash}
										loading="eager"
									/>
								</a>
							{:else}
								<BlurhashImage
									class={cn(
										'mx-auto rounded-xl border border-border/40 object-cover shadow-lg transition-[width,height] duration-200 max-lg:landscape:absolute max-lg:landscape:top-1/2 max-lg:landscape:left-6 max-lg:landscape:h-32 max-lg:landscape:w-32 max-lg:landscape:-translate-y-1/2',
										isMomentsPanelOpen
											? 'h-20 w-20 sm:h-28 sm:w-28'
											: 'h-44 w-44 sm:h-64 sm:w-64 [@media(max-height:700px)]:h-36 [@media(max-height:700px)]:w-36'
									)}
									src={coverSrc}
									alt={audioStore.currentTrack?.title ?? strings.volume.illustrationsTab}
									blurhash={audioStore.currentTrack?.blurhash}
									loading="eager"
								/>
							{/if}
						{/if}

						<div class="w-full max-lg:landscape:pl-40">
							{#if isLiveBroadcast && !isBroadcastHost}
								<div class="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
									<div
										class="h-full rounded-full bg-primary transition-[width]"
										style="width: {Math.min(100, audioStore.progress)}%"
									></div>
									{#each broadcastTicks as left, index (index)}
										<span
											class="pointer-events-none absolute top-0 h-full w-[3px] -translate-x-1/2 bg-amber-300"
											style="left: {left}%"
											title={strings.player.illustrationTitle}
										></span>
									{/each}
								</div>
							{:else}
								<div class="relative">
									<AudioPlayer.SeekBar class="w-full" markers={combinedSeekMarkers} />
									<div
										class="pointer-events-none absolute inset-x-0 top-1/2 z-[90] h-1.5 -translate-y-1/2 overflow-hidden"
									>
										{#each broadcastTicks as left, index (index)}
											<span
												class="absolute top-0 h-full w-[3px] -translate-x-1/2 bg-amber-300"
												style="left: {left}%"
												title={strings.player.illustrationTitle}
											></span>
										{/each}
									</div>
								</div>
							{/if}
						</div>

						<!-- Main playback controls — mobile-optimized sizing -->
						<div class="max-lg:landscape:pl-40">
							<div class="max-lg:landscape:hidden">{@render drawerControls()}</div>
							<div class="hidden max-lg:landscape:block">{@render landscapeControls()}</div>
						</div>

						<!-- Secondary controls -->
						{#if !isLiveBroadcast || isBroadcastHost}
							<div
								class="flex items-center justify-evenly gap-2 pt-2 max-lg:landscape:flex max-lg:landscape:items-center max-lg:landscape:justify-end max-lg:landscape:gap-1 max-lg:landscape:pt-0 max-lg:landscape:[&_button]:h-8 max-lg:landscape:[&_button]:w-8"
							>
								<Tooltip.Root>
									<Tooltip.Trigger>
										{#snippet child({ props })}
											<Button
												{...props}
												variant="ghost"
												size="icon"
												class="h-11 w-11 text-muted-foreground hover:text-foreground"
												onclick={openBookmarkModal}
												aria-label={strings.player.addBookmark}
											>
												<BookmarkIcon class="h-5 w-5" />
											</Button>
										{/snippet}
									</Tooltip.Trigger>
									<Tooltip.Content sideOffset={6} class="z-[110]">
										{strings.player.addBookmark}
									</Tooltip.Content>
								</Tooltip.Root>
								{#if activeChapterMoments.length > 0 && !isLiveBroadcast}
									<Button
										type="button"
										variant={isMomentsPanelOpen ? 'secondary' : 'ghost'}
										size="icon"
										class="relative h-11 w-11 text-muted-foreground hover:text-foreground"
										onclick={() => {
											isMomentsPanelOpen = !isMomentsPanelOpen;
											if (isMomentsPanelOpen) isSpeedMenuOpen = false;
										}}
										aria-label="Моменты главы"
										aria-expanded={isMomentsPanelOpen}
									>
										<ListMusic class="h-5 w-5" />
										<span
											class="absolute -right-0.5 -bottom-0.5 rounded bg-background px-1 text-[9px] font-semibold tabular-nums"
										>
											{activeChapterMoments.length}
										</span>
									</Button>
								{/if}
								{#if canSubmitTimecodes && !isBroadcast}
									<Button
										type="button"
										variant="ghost"
										size="icon"
										class="h-11 w-11 text-muted-foreground hover:text-foreground"
										onclick={() => (isSubmitMomentModalOpen = true)}
										aria-label="Предложить таймкод"
									>
										<Clock class="h-5 w-5" />
									</Button>
								{/if}
								{#if !isLiveBroadcast}<AudioPlayer.Download />{/if}
								<AudioPlayer.SleepTimer class="flex" />
								<Button
									type="button"
									variant="ghost"
									size="icon"
									class="relative h-11 w-11 text-muted-foreground hover:text-foreground"
									onclick={() => {
										isSpeedMenuOpen = !isSpeedMenuOpen;
										if (isSpeedMenuOpen) isMomentsPanelOpen = false;
									}}
									aria-label={strings.player.speedAria(Math.round(audioStore.playbackRate * 100))}
								>
									<Gauge class="h-5 w-5" />
									<span
										class="absolute -right-0.5 -bottom-0.5 rounded bg-background px-0.5 text-[8px] font-semibold tabular-nums"
									>
										{Math.round(audioStore.playbackRate * 100)}%
									</span>
								</Button>
							</div>

							{#if isSpeedMenuOpen}
								<div
									class="mt-1 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-border/50 bg-muted/30 p-2 max-lg:landscape:ml-40 max-lg:landscape:flex-nowrap max-lg:landscape:justify-end max-lg:landscape:gap-1 max-lg:landscape:overflow-x-auto max-lg:landscape:px-2 max-lg:landscape:py-1.5 max-lg:landscape:[&_button]:h-8 max-lg:landscape:[&_button]:min-w-10 max-lg:landscape:[&_button]:px-1.5 max-lg:landscape:[&_button]:text-[11px]"
								>
									<span class="mr-1 text-xs text-muted-foreground">{strings.player.speedLabel}</span
									>
									{#each [0.75, 1, 1.25, 1.5, 1.75, 2] as rate (rate)}
										<button
											type="button"
											class="min-w-12 cursor-pointer rounded-lg px-2 py-1.5 font-mono text-xs tabular-nums transition {Math.abs(
												audioStore.playbackRate - rate
											) < 0.01
												? 'bg-primary text-primary-foreground'
												: 'bg-background text-foreground hover:bg-muted'}"
											onclick={() => {
												audioStore.setPlaybackRate(rate);
												isSpeedMenuOpen = false;
											}}
										>
											{Math.round(rate * 100)}%
										</button>
									{/each}
								</div>
							{/if}

							{#if isMomentsPanelOpen && activeChapterMoments.length > 0 && !isLiveBroadcast}
								<div
									class="mt-1 rounded-xl border border-border/50 bg-muted/30 p-2.5 max-lg:landscape:ml-40"
									role="region"
									aria-label="Моменты главы"
								>
									{@render momentsPanelContent('max-h-48 max-lg:landscape:max-h-28')}
								</div>
							{/if}
						{/if}

						{#if !isLiveBroadcast && audioStore.undoSeekAvailable && audioStore.lastSeekFrom !== null}
							<div
								class="flex items-center justify-center gap-2 rounded-full border border-primary/40 bg-background/95 px-3 py-2 text-sm font-medium shadow-sm max-lg:landscape:ml-40"
							>
								<RotateCcw class="h-4 w-4 text-primary" />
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
							</div>
						{/if}
					</div>
				</Drawer.Content>
			</Drawer.Root>
		</div>
	</AudioPlayer.Root>

	{#snippet momentsPanelContent(maxHeightClass: string)}
		<div class="mb-2 flex items-center justify-between gap-2">
			<p class="text-xs font-semibold">Моменты главы ({activeChapterMoments.length})</p>
			<div class="flex items-center gap-1.5">
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
					onclick={() => (showSpoilerMoments = !showSpoilerMoments)}
				>
					<Eye class="h-3 w-3" />
					{showSpoilerMoments ? 'Скрыть спойлеры' : 'Показать все'}
				</button>
				<button
					type="button"
					class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					aria-label={strings.common.close}
					onclick={() => (isMomentsPanelOpen = false)}
				>
					<X class="h-3.5 w-3.5" />
				</button>
			</div>
		</div>
		<ul class="{maxHeightClass} space-y-1 overflow-y-auto overscroll-contain pr-1">
			{#each activeChapterMoments as moment (moment.id)}
				{@const locked = isMomentLocked(moment)}
				<li>
					<button
						type="button"
						class="flex w-full items-center gap-2 rounded-lg border border-border/40 bg-background/80 px-2.5 py-1.5 text-left text-xs transition hover:bg-muted/50"
						onclick={() => {
							audioStore.seek(moment.timestampSeconds);
							if (!audioStore.isPlaying) audioStore.play();
						}}
					>
						<span class="shrink-0 font-mono text-[11px] text-primary tabular-nums">
							{formatDuration(moment.timestampSeconds)}
						</span>
						{#if locked}
							<span class="flex min-w-0 flex-1 items-center gap-1 text-muted-foreground">
								<Lock class="h-3 w-3 shrink-0" />
								<span class="truncate">Спойлер</span>
							</span>
						{:else}
							<span class="min-w-0 flex-1 truncate font-medium">{moment.title}</span>
						{/if}
						{#if moment.illustrationId}
							<span class="h-2 w-2 shrink-0 rounded-full bg-violet-500" title="Иллюстрация"></span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/snippet}

	{#if !isDrawerOpen && isMomentsPanelOpen && activeChapterMoments.length > 0 && !isLiveBroadcast}
		<div
			class="fixed right-3 z-[95] w-[min(92vw,360px)] rounded-xl border border-border bg-background/95 p-3 shadow-xl backdrop-blur transition-[bottom] duration-200 {audioStore.undoSeekAvailable &&
			audioStore.lastSeekFrom !== null
				? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]'
				: 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]'}"
			role="region"
			aria-label="Моменты главы"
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
			class="pointer-events-none sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[200] h-0 w-full"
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

{#if canSubmitTimecodes && audioStore.currentTrack && !isBroadcast}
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
