<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Badge } from '$lib/shared/ui/badge';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import ClipViews from '$lib/features/bookmarks/ui/ClipViews.svelte';
	import { buildClipWaveformBars, clipSegmentProgress } from '$lib/entities/clip';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { buildShareUrl } from '$lib/shared/lib/share.js';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { audioStore } from '$lib/features/audio-player';
	import { trackEvent } from '$lib/features/client';
	import { Clock } from '@lucide/svelte';
	import { syncService } from '$lib/features/services';
	import type { BookmarkClipPageData } from '$lib/server/bookmark-clip-page';
	import {
		ClipAuthorBadge,
		ClipPageActions,
		ClipPlayerCard,
		ClipQuote,
		clampClipTime,
		clipCoverUrl,
		clipCurrentTime,
		clipDurationSeconds,
		clipOgDescription,
		clipOgImage,
		clipOgTitle,
		clipRangeLabel,
		clipResumeTime,
		clipSeekSeconds,
		isCurrentClipTrack,
		type ClipSaveState
	} from '$lib/features/bookmarks/ui/bookmark-parts';

	let { data }: { data: BookmarkClipPageData } = $props();

	const clipWindow = $derived({
		startSeconds: data.clip.startSeconds,
		endSeconds: data.clip.endSeconds
	});
	const clipDuration = $derived(clipDurationSeconds(clipWindow));
	const volumeLabel = $derived(formatVolumeLabel(data.volume));
	const coverUrl = $derived(clipCoverUrl(data.volume, data.book));
	const coverBlurhash = $derived(data.volume.blurhash || data.book.blurhash || null);
	const waveformBars = $derived(buildClipWaveformBars(data.clip.id, 44));

	const fullChapterHref = $derived(
		buildShareUrl({
			bookId: data.book.id,
			volumeId: data.volume.id,
			chapterId: data.chapter.id,
			timestamp: data.clip.startSeconds,
			versionId: data.clip.versionId
		})
	);

	const ogTitle = $derived(clipOgTitle(data.chapter.title, data.book.title));
	const ogDescription = $derived(
		clipOgDescription({
			note: data.clip.note,
			window: clipWindow,
			bookTitle: data.book.title,
			volumeLabel
		})
	);
	const ogImage = $derived(clipOgImage(coverUrl, page.url.origin));

	let copied = $state(false);
	let hasTrackedPlay = false;
	let pendingTime = $state<number | null>(null);
	let saveState = $state<ClipSaveState>('idle');
	let saveError = $state('');

	const isClipCurrent = $derived(
		isCurrentClipTrack(
			audioStore.currentTrack,
			{ ...clipWindow, versionId: data.clip.versionId },
			data.chapter.id
		)
	);
	const isPlaying = $derived(isClipCurrent && audioStore.isPlaying);
	const isLoading = $derived(isClipCurrent && audioStore.isLoading);
	const loadError = $derived(
		isClipCurrent && audioStore.isError
			? (audioStore.errorMessage ?? strings.clipPage.loadAudioError)
			: ''
	);
	const currentTime = $derived(
		clipCurrentTime(clipWindow, {
			isCurrent: isClipCurrent,
			playerTime: audioStore.currentTime,
			pendingTime
		})
	);

	const authHref = $derived(`${resolve('/auth')}?from=${encodeURIComponent(page.url.pathname)}`);
	const bookmarksHref = $derived(resolve('/bookmarks'));
	const subscriptionHref = $derived(resolve('/subscription'));

	async function saveToBookmarks() {
		if (saveState === 'saving' || saveState === 'saved') return;
		saveState = 'saving';
		saveError = '';
		try {
			const res = await fetch(`/api/clips/${data.clip.id}/save`, { method: 'POST' });
			if (res.status === 401) {
				window.location.href = authHref;
				return;
			}
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				saveState = 'error';
				saveError = payload?.error ?? strings.clipPage.saveErrorFallback;
				return;
			}
			saveState = 'saved';
			void syncService.syncUserData().catch(() => {});
		} catch {
			saveState = 'error';
			saveError = strings.clipPage.networkError;
		}
	}

	const segment = $derived(
		clipSegmentProgress(currentTime, data.clip.startSeconds, data.clip.endSeconds)
	);

	function buildClipTrack(startTime: number) {
		return {
			id: data.chapter.id,
			url: data.audioUrl,
			title: data.chapter.title,
			duration: data.chapter.durationSeconds,
			versionId: data.clip.versionId,
			album: data.volume.title,
			artist: data.book.title,
			artwork: coverUrl,
			blurhash: coverBlurhash,
			volumeId: data.volume.id,
			bookId: data.book.id,
			startTime,
			clipStart: data.clip.startSeconds,
			clipEnd: data.clip.endSeconds,
			clipPreview: true
		};
	}

	/**
	 * Playback goes through the shared audioStore/htmlAudio pipeline (source
	 * fallbacks, retries, MediaSession). The track is flagged as a clip preview
	 * so it is not saved as listening progress and the full global bar stays
	 * hidden on this page.
	 */
	function startClip(targetSeconds: number) {
		pendingTime = null;
		audioStore.setQueueAndPlay([buildClipTrack(clampClipTime(clipWindow, targetSeconds))], 0);
	}

	// Analytics fire only once the shared player actually reports playback.
	$effect(() => {
		if (!isPlaying || hasTrackedPlay) return;
		hasTrackedPlay = true;
		trackEvent('clip_play', { clipId: data.clip.id, chapterId: data.chapter.id });
	});

	function togglePlay() {
		if (!isClipCurrent) {
			startClip(pendingTime ?? data.clip.startSeconds);
			return;
		}
		if (isLoading) return;
		if (audioStore.isError) {
			window.dispatchEvent(new CustomEvent('hedgehog:audio-retry'));
			return;
		}
		if (audioStore.isPlaying) {
			audioStore.pause();
			return;
		}
		const resumeAt = pendingTime ?? audioStore.currentTime;
		startClip(clipResumeTime(clipWindow, resumeAt));
	}

	function replayFromStart() {
		startClip(data.clip.startSeconds);
	}

	function seekToRatio(ratio: number) {
		const target = clipSeekSeconds(clipWindow, ratio);
		if (isClipCurrent && !audioStore.isLoading) {
			pendingTime = null;
			audioStore.seek(target);
		} else {
			pendingTime = target;
		}
	}

	// A seek chosen while the shared player is still loading is applied once
	// metadata is ready (htmlAudio ignores setCurrentTime before HAVE_METADATA).
	$effect(() => {
		const target = pendingTime;
		if (target === null || !isClipCurrent || audioStore.isLoading) return;
		pendingTime = null;
		audioStore.seek(target);
	});

	async function copyLink() {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(page.url.href);
			copied = true;
			trackEvent('share_copy', { kind: 'clip_link', clipId: data.clip.id });
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			// ignore clipboard error
		}
	}

	onDestroy(() => {
		if (audioStore.currentTrack?.clipPreview === true) audioStore.pause();
	});
</script>

<svelte:head>
	<title>{ogTitle}</title>
	<meta name="description" content={ogDescription} />
	<meta property="og:site_name" content={strings.common.appName} />
	<meta property="og:type" content="music.song" />
	<meta property="og:title" content={ogTitle} />
	<meta property="og:description" content={ogDescription} />
	<meta property="og:image" content={ogImage} />
	<meta property="og:url" content={page.url.href} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={ogTitle} />
	<meta name="twitter:description" content={ogDescription} />
	<meta name="twitter:image" content={ogImage} />
</svelte:head>

<div class="layout-content mx-auto max-w-3xl py-8 md:py-14">
	<div
		class="relative overflow-hidden rounded-3xl border border-border/60 bg-card/80 shadow-xl backdrop-blur-md"
	>
		<!-- Ambient cover backdrop -->
		<div
			class="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-25 blur-3xl"
			style="background-image: url('{resolveMediaUrl(
				coverUrl
			)}'); background-size: cover; background-position: center;"
			aria-hidden="true"
		></div>

		<div class="relative z-10 space-y-6 p-6 sm:p-8">
			<!-- Header: fragment range + views -->
			<div class="flex flex-wrap items-center justify-between gap-2">
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-secondary px-3 py-1 text-xs font-semibold text-foreground"
				>
					<Clock class="h-3.5 w-3.5 text-primary" />
					<span>{clipRangeLabel(clipWindow)}</span>
				</span>
				<div class="flex items-center gap-3 text-xs text-muted-foreground">
					<ClipViews
						clipId={data.clip.id}
						initialCount={data.clip.viewsCount}
						track={!data.viewer.isOwner}
					/>
					{#if !data.isPublic}
						<Badge variant="outline" class="rounded-full">{strings.clipPage.linkHiddenBadge}</Badge>
					{/if}
				</div>
			</div>

			<!-- Cover + Book/Volume/Chapter info -->
			<div
				class="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left"
			>
				<a
					href={resolve(`/books/${data.book.id}/${data.volume.id}`)}
					class="shrink-0 transition-transform hover:scale-[1.02]"
				>
					<BlurhashImage
						src={coverUrl}
						blurhash={coverBlurhash}
						alt={data.volume.title}
						class="aspect-[7/10] w-28 rounded-2xl border border-border/50 shadow-lg sm:w-32"
						loading="eager"
					/>
				</a>

				<div class="min-w-0 flex-1 space-y-2">
					<p class="text-xs font-semibold tracking-wider text-primary uppercase">
						{data.book.title} · {volumeLabel}
					</p>
					<h1 class="text-xl font-black tracking-tight text-foreground sm:text-2xl">
						{data.chapter.title}
					</h1>
					<p class="text-sm text-muted-foreground">{data.volume.title}</p>

					{#if data.clip.authorName}
						<ClipAuthorBadge
							name={data.clip.authorName}
							image={data.clip.authorImage}
							premium={data.clip.authorPremium}
							href={data.authorIsPublicDonor && data.clip.authorUserId ? resolve('/donors') : null}
						/>
					{/if}
				</div>
			</div>

			<!-- Quote / Note -->
			{#if data.clip.note}
				<ClipQuote note={data.clip.note} />
			{/if}

			<!-- Scoped Clip Waveform Player -->
			<ClipPlayerCard
				startSeconds={data.clip.startSeconds}
				duration={clipDuration}
				bars={waveformBars}
				percent={segment.percent}
				elapsed={segment.elapsed}
				{isPlaying}
				{isLoading}
				{loadError}
				onTogglePlay={togglePlay}
				onSeek={seekToRatio}
				onReplay={replayFromStart}
			/>

			<!-- Actions -->
			<ClipPageActions
				{fullChapterHref}
				{copied}
				onCopy={copyLink}
				isOwner={data.viewer.isOwner}
				alreadySaved={data.viewer.alreadySaved}
				isAuthenticated={data.viewer.isAuthenticated}
				canSave={data.viewer.canSave}
				{saveState}
				{saveError}
				{bookmarksHref}
				{authHref}
				{subscriptionHref}
				onSave={saveToBookmarks}
			/>
		</div>
	</div>
</div>
