<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '$lib/shared/ui/button';
	import { Badge } from '$lib/shared/ui/badge';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import ClipViews from '$lib/features/bookmarks/ui/ClipViews.svelte';
	import { buildClipWaveformBars, clipSegmentProgress } from '$lib/entities/clip';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import { buildShareUrl } from '$lib/shared/lib/share.js';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { audioStore } from '$lib/features/audio-player';
	import { trackEvent } from '$lib/features/client';
	import {
		BookOpen,
		Bookmark as BookmarkIcon,
		Check,
		Clock,
		Copy,
		Crown,
		Loader2,
		Pause,
		Play,
		Quote,
		RotateCcw
	} from '@lucide/svelte';
	import { syncService } from '$lib/features/services';
	import type { BookmarkClipPageData } from '$lib/server/bookmark-clip-page';

	let { data }: { data: BookmarkClipPageData } = $props();

	const clipDuration = $derived(Math.max(1, data.clip.endSeconds - data.clip.startSeconds));
	const volumeLabel = $derived(formatVolumeLabel(data.volume));
	const coverUrl = $derived(data.volume.coverUrl || data.book.coverUrl || '/logo.webp');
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

	const ogTitle = $derived(
		pageTitle(`${data.chapter.title} · ${data.book.title} — ${strings.clipPage.ogTitleSuffix}`)
	);
	const ogDescription = $derived(
		data.clip.note
			? strings.clipPage.ogNoteDescription(
					data.clip.note,
					`${formatDuration(data.clip.startSeconds)}–${formatDuration(data.clip.endSeconds)}`,
					volumeLabel
				)
			: strings.clipPage.ogDefaultDescription(
					`${formatDuration(data.clip.startSeconds)}–${formatDuration(data.clip.endSeconds)}`,
					data.book.title,
					volumeLabel
				)
	);
	const ogImage = $derived.by(() => {
		const resolved = resolveMediaUrl(coverUrl);
		try {
			return new URL(resolved, page.url.origin).href;
		} catch {
			return new URL('/logo.webp', page.url.origin).href;
		}
	});

	let copied = $state(false);
	let hasTrackedPlay = false;
	let pendingTime = $state<number | null>(null);
	let saveState = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let saveError = $state('');

	const isClipCurrent = $derived.by(() => {
		const track = audioStore.currentTrack;
		return (
			track?.clipPreview === true &&
			String(track.id) === data.chapter.id &&
			(track.versionId ?? 'default') === data.clip.versionId &&
			track.clipStart === data.clip.startSeconds &&
			track.clipEnd === data.clip.endSeconds
		);
	});
	const isPlaying = $derived(isClipCurrent && audioStore.isPlaying);
	const isLoading = $derived(isClipCurrent && audioStore.isLoading);
	const loadError = $derived(
		isClipCurrent && audioStore.isError
			? (audioStore.errorMessage ?? strings.clipPage.loadAudioError)
			: ''
	);
	const currentTime = $derived(
		pendingTime ??
			(isClipCurrent
				? Math.max(data.clip.startSeconds, Math.min(data.clip.endSeconds, audioStore.currentTime))
				: data.clip.startSeconds)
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

	function clampToClip(seconds: number): number {
		const max = Math.max(data.clip.startSeconds, data.clip.endSeconds - 0.25);
		return Math.max(data.clip.startSeconds, Math.min(max, seconds));
	}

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
		audioStore.setQueueAndPlay([buildClipTrack(clampToClip(targetSeconds))], 0);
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
		const fromStart = resumeAt >= data.clip.endSeconds - 0.5 || resumeAt < data.clip.startSeconds;
		startClip(fromStart ? data.clip.startSeconds : resumeAt);
	}

	function replayFromStart() {
		startClip(data.clip.startSeconds);
	}

	function seekToPercent(percent: number) {
		const ratio = Math.max(0, Math.min(1, percent));
		const target = data.clip.startSeconds + ratio * clipDuration;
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

	// Hold/drag anywhere on the waveform to preview the seek target first.
	let previewPercent = $state<number | null>(null);
	let isScrubbing = $state(false);

	function percentFromClientX(clientX: number, el: HTMLElement): number {
		const rect = el.getBoundingClientRect();
		if (rect.width <= 0) return 0;
		return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
	}

	function previewSeconds(percent: number): number {
		return data.clip.startSeconds + (percent / 100) * clipDuration;
	}

	function beginScrub(event: PointerEvent) {
		const el = event.currentTarget as HTMLElement;
		event.preventDefault();
		isScrubbing = true;
		previewPercent = percentFromClientX(event.clientX, el);

		const move = (moveEvent: PointerEvent) => {
			previewPercent = percentFromClientX(moveEvent.clientX, el);
		};
		const finish = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', finish);
			window.removeEventListener('pointercancel', finish);
			const target = previewPercent;
			isScrubbing = false;
			previewPercent = null;
			if (target !== null) seekToPercent(target / 100);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', finish);
		window.addEventListener('pointercancel', finish);
	}

	function handleWaveformHover(event: PointerEvent) {
		if (isScrubbing) return;
		previewPercent = percentFromClientX(event.clientX, event.currentTarget as HTMLElement);
	}

	function handleWaveformLeave() {
		if (!isScrubbing) previewPercent = null;
	}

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

{#snippet waveformBarsList(filled: boolean)}
	{#each waveformBars as height, index (index)}
		<span
			class="flex-1 rounded-full {filled ? 'bg-primary' : 'bg-muted-foreground/25'}"
			style="height: {Math.round(height * 100)}%;"
		></span>
	{/each}
{/snippet}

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
					<span
						>{formatDuration(data.clip.startSeconds)} – {formatDuration(data.clip.endSeconds)}</span
					>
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
						{#if data.authorIsPublicDonor && data.clip.authorUserId}
							<a
								href={resolve('/donors')}
								class="inline-flex items-center gap-2 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
								title={strings.clipPage.openInDonorsTitle}
							>
								<UserAvatar
									src={data.clip.authorImage}
									name={data.clip.authorName}
									premium={data.clip.authorPremium}
									size={16}
									decorative
								/>
								<span
									>{strings.clipPage.sharedByPrefix}
									<strong class="text-foreground">{data.clip.authorName}</strong></span
								>
							</a>
						{:else}
							<div
								class="inline-flex items-center gap-2 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-xs text-muted-foreground"
							>
								<UserAvatar
									src={data.clip.authorImage}
									name={data.clip.authorName}
									premium={data.clip.authorPremium}
									size={16}
									decorative
								/>
								<span
									>{strings.clipPage.sharedByPrefix}
									<strong class="text-foreground">{data.clip.authorName}</strong></span
								>
							</div>
						{/if}
					{/if}
				</div>
			</div>

			<!-- Quote / Note -->
			{#if data.clip.note}
				<blockquote
					class="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed text-foreground italic"
				>
					<Quote class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
					<p class="break-words whitespace-pre-wrap">{data.clip.note}</p>
				</blockquote>
			{/if}

			<!-- Scoped Clip Waveform Player -->
			<div class="space-y-4 rounded-2xl border border-border/60 bg-background/70 p-4 sm:p-5">
				<div class="flex items-center gap-3">
					<Button
						size="icon"
						class="h-12 w-12 shrink-0 rounded-full shadow-md"
						onclick={togglePlay}
						aria-label={isPlaying ? strings.clipPage.pauseAria : strings.clipPage.playClipAria}
					>
						{#if isLoading}
							<Loader2 class="h-5 w-5 animate-spin" />
						{:else if isPlaying}
							<Pause class="h-5 w-5 fill-current" />
						{:else}
							<Play class="ml-0.5 h-5 w-5 fill-current" />
						{/if}
					</Button>

					<!-- Interactive waveform strictly scoped to [startSeconds, endSeconds] -->
					<div class="min-w-0 flex-1 space-y-1.5">
						<div
							role="slider"
							tabindex="0"
							aria-label={strings.clipPage.positionAria}
							aria-valuemin={0}
							aria-valuemax={clipDuration}
							aria-valuenow={Math.round(segment.elapsed)}
							class="relative flex h-12 w-full cursor-pointer touch-none items-center select-none"
							onpointerdown={beginScrub}
							onpointermove={handleWaveformHover}
							onpointerleave={handleWaveformLeave}
							onkeydown={(event) => {
								if (event.key === 'ArrowRight') {
									event.preventDefault();
									seekToPercent((segment.elapsed + 5) / clipDuration);
								} else if (event.key === 'ArrowLeft') {
									event.preventDefault();
									seekToPercent((segment.elapsed - 5) / clipDuration);
								}
							}}
						>
							<div class="flex h-full w-full items-center gap-[3px]">
								{@render waveformBarsList(false)}
							</div>
							<!-- Smooth fill: the whole progress layer is clipped, no block-by-block painting -->
							<div
								class="pointer-events-none absolute inset-0 transition-[clip-path] duration-200 ease-linear"
								style="clip-path: inset(0 {Math.max(0, 100 - segment.percent)}% 0 0)"
							>
								<div class="flex h-full w-full items-center gap-[3px]">
									{@render waveformBarsList(true)}
								</div>
							</div>
							<!-- Seek preview while holding/dragging -->
							{#if previewPercent !== null}
								<div
									class="pointer-events-none absolute inset-0 z-10"
									style="clip-path: inset(0 {100 - previewPercent}% 0 0)"
								>
									<div class="flex h-full w-full items-center gap-[3px] opacity-40">
										{@render waveformBarsList(true)}
									</div>
								</div>
								<div
									class="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 rounded-full bg-foreground/80"
									style="left: {previewPercent}%"
								></div>
								<div
									class="pointer-events-none absolute -top-8 z-20 -translate-x-1/2 rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap text-foreground shadow-sm"
									style="left: clamp(22px, {previewPercent}%, calc(100% - 22px))"
								>
									{formatDuration(previewSeconds(previewPercent))}
								</div>
							{/if}
						</div>

						<div class="flex justify-between font-mono text-[11px] text-muted-foreground">
							<span>{formatDuration(segment.elapsed)}</span>
							<span>{formatDuration(clipDuration)}</span>
						</div>
					</div>

					<Button
						variant="ghost"
						size="icon"
						class="h-9 w-9 shrink-0 rounded-full text-muted-foreground"
						onclick={replayFromStart}
						title={strings.clipPage.fromStartTitle}
						aria-label={strings.clipPage.fromStartAria}
					>
						<RotateCcw class="h-4 w-4" />
					</Button>
				</div>

				{#if loadError}
					<p class="text-xs text-destructive" role="alert">{loadError}</p>
				{/if}
			</div>

			<!-- Actions -->
			<div class="flex flex-wrap items-center gap-2.5">
				<Button href={fullChapterHref} class="gap-2 rounded-xl font-semibold">
					<BookOpen class="h-4 w-4" />
					<span>{strings.clipPage.listenFullChapter}</span>
				</Button>
				<Button variant="outline" class="gap-2 rounded-xl" onclick={copyLink}>
					{#if copied}
						<Check class="h-4 w-4 text-success-500" />
						<span>{strings.clipPage.linkCopied}</span>
					{:else}
						<Copy class="h-4 w-4" />
						<span>{strings.clipPage.copyLink}</span>
					{/if}
				</Button>
				{#if data.viewer.isOwner}
					<!-- Own share: nothing to save for the author -->
				{:else if data.viewer.alreadySaved}
					<Button variant="outline" class="gap-2 rounded-xl" href={bookmarksHref}>
						<Check class="h-4 w-4 text-success-500" />
						<span>{strings.clipPage.alreadySaved}</span>
					</Button>
				{:else if !data.viewer.isAuthenticated}
					<Button variant="outline" class="gap-2 rounded-xl" href={authHref}>
						<BookmarkIcon class="h-4 w-4" />
						<span>{strings.clipPage.signInToSave}</span>
					</Button>
				{:else if !data.viewer.canSave}
					<Button variant="outline" class="gap-2 rounded-xl" href={subscriptionHref}>
						<Crown class="h-4 w-4 text-warning-500" />
						<span>{strings.clipPage.saveNeedsSub}</span>
					</Button>
				{:else if saveState === 'saved'}
					<Button variant="outline" class="gap-2 rounded-xl" href={bookmarksHref}>
						<Check class="h-4 w-4 text-success-500" />
						<span>{strings.clipPage.savedToMyBookmarks}</span>
					</Button>
				{:else}
					<Button
						variant="outline"
						class="gap-2 rounded-xl"
						onclick={saveToBookmarks}
						disabled={saveState === 'saving'}
					>
						{#if saveState === 'saving'}
							<Loader2 class="h-4 w-4 animate-spin" />
							<span>{strings.common.saving}</span>
						{:else}
							<BookmarkIcon class="h-4 w-4" />
							<span>{strings.clipPage.saveToBookmarks}</span>
						{/if}
					</Button>
				{/if}
			</div>
			{#if saveError}
				<p class="text-xs text-destructive" role="alert">
					{saveError}
					{#if data.viewer.isAuthenticated && !data.viewer.canSave}
						<a href={resolve('/subscription')} class="underline">{strings.clipPage.subscribeLink}</a
						>
					{/if}
				</p>
			{/if}
		</div>
	</div>
</div>
