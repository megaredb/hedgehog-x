<script lang="ts">
	import { onMount } from 'svelte';
	import type { ShowcaseBook } from '$lib/shared/types';
	import { getMediaUrlCandidates, resolveMediaUrl } from '$lib/shared/lib/utils';
	import { reportUnavailableMedia } from '$lib/shared/lib/media-error-reporter';
	import { showcasePreloadHref, showcaseSrcset } from '$lib/features/client';
	import { SvelteMap } from 'svelte/reactivity';
	import {
		ShowcaseBackgroundSlide,
		nextShowcaseVideoCandidate,
		sameOriginVideoCandidate,
		showcaseVideoSource
	} from '$lib/features/showcase/ui/showcase-parts';

	let {
		books,
		currentIndex,
		isVideoPlaying
	}: {
		books: ShowcaseBook[];
		currentIndex: number;
		isVideoPlaying: boolean;
	} = $props();

	// Video element references for playback management
	let videoElements = $state<(HTMLVideoElement | null)[]>([]);
	let videoCandidateIndices = $state<Record<string, number>>({});
	// The video is layered above the still image. Rendering it at opacity:1 from
	// the start made its first decoded frame pop in abruptly (the CSS transition
	// never ran because the class never changed). Wait for a frame, then fade.
	let readyVideoIds = $state<Record<string, boolean>>({});
	// Playback starts only after the cross-fade; the first frame is frozen under
	// the still image so the video cannot fade in already zoomed by its intro.
	let playingVideoIds = $state<Record<string, boolean>>({});
	const revealTimers = new SvelteMap<string, ReturnType<typeof setTimeout>>();

	function markVideoReady(book: ShowcaseBook, index: number) {
		if (readyVideoIds[book.id]) return;
		const video = videoElements[index];
		// Freeze the first frame while the still image cross-fades into the
		// video. Otherwise the video keeps playing under the fade and becomes
		// visible already zoomed/panned, which looks like a jump on every load.
		if (video) {
			video.pause();
			try {
				video.currentTime = 0;
			} catch {
				// Seeking can fail before the metadata is ready.
			}
		}
		readyVideoIds = { ...readyVideoIds, [book.id]: true };
		const timer = setTimeout(() => {
			revealTimers.delete(book.id);
			playingVideoIds = { ...playingVideoIds, [book.id]: true };
		}, 1100);
		revealTimers.set(book.id, timer);
	}

	// With preload="auto" every video can finish loading before Svelte attaches
	// the loadeddata listener. Poll readyState once for all slides so both
	// backgrounds start playing even when they are not the active one.
	$effect(() => {
		if (!isVideoPlaying) return;
		let cancelled = false;
		const timers: ReturnType<typeof setTimeout>[] = [];
		books.forEach((book, index) => {
			const video = videoElements[index];
			if (!video || readyVideoIds[book.id]) return;
			const check = () => {
				if (cancelled) return;
				if (video.readyState >= 2) {
					markVideoReady(book, index);
					return;
				}
				timers.push(setTimeout(check, 100));
			};
			timers.push(setTimeout(check, 0));
		});
		return () => {
			cancelled = true;
			for (const timer of timers) clearTimeout(timer);
		};
	});

	$effect(() => () => {
		for (const timer of revealTimers.values()) clearTimeout(timer);
		revealTimers.clear();
	});

	function registerVideoElement(index: number, element: HTMLVideoElement | null) {
		videoElements[index] = element;
	}

	function sameOriginCandidate(book: ShowcaseBook): string | undefined {
		if (typeof window === 'undefined') return undefined;
		return sameOriginVideoCandidate(
			getMediaUrlCandidates(book.bgVideo),
			window.location.origin,
			window.location.href
		);
	}

	function videoSrcFor(book: ShowcaseBook): string {
		const offline = typeof navigator !== 'undefined' && !navigator.onLine;
		return showcaseVideoSource(
			getMediaUrlCandidates(book.bgVideo),
			videoCandidateIndices[book.id],
			!offline,
			offline ? sameOriginCandidate(book) : undefined
		);
	}

	function handleVideoError(book: ShowcaseBook, index: number) {
		const candidates = getMediaUrlCandidates(book.bgVideo);
		const next = nextShowcaseVideoCandidate(videoCandidateIndices[book.id], candidates.length);
		if (next === null) {
			reportUnavailableMedia({
				kind: 'video',
				originalUrl: book.bgVideo,
				attemptedUrls: candidates,
				reason: 'Фоновое видео недоступно по всем зеркалам'
			});
			return;
		}
		videoCandidateIndices = { ...videoCandidateIndices, [book.id]: next };
		readyVideoIds = { ...readyVideoIds, [book.id]: false };
		playingVideoIds = { ...playingVideoIds, [book.id]: false };
		const pending = revealTimers.get(book.id);
		if (pending) {
			clearTimeout(pending);
			revealTimers.delete(book.id);
		}
		// The first CDN candidate may be blocked while the media proxy works.
		// Reload after the candidate state has been applied and retry playback.
		setTimeout(() => {
			const video = videoElements[index];
			if (!video) return;
			video.preload = isVideoPlaying ? 'auto' : 'metadata';
			video.load();
			if (isVideoPlaying) void video.play().catch(() => {});
		}, 100);
	}

	// A page restored from the back-forward cache keeps the component state but
	// browsers pause media. The preference is still "on", so resume explicitly
	// instead of waiting for a user gesture that the persisted state never gets.
	onMount(() => {
		const resume = () => {
			if (!isVideoPlaying) return;
			for (const [index, book] of books.entries()) {
				if (!playingVideoIds[book.id]) continue;
				const video = videoElements[index];
				if (video?.paused) void video.play().catch(() => {});
			}
		};
		const onVisibility = () => {
			if (document.visibilityState === 'visible') resume();
		};
		window.addEventListener('pageshow', resume);
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			window.removeEventListener('pageshow', resume);
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});

	// Action updates can run before the video element has a source; retry once
	// the DOM is settled for every ready slide, not only the current one.
	$effect(() => {
		if (!isVideoPlaying) return;
		const timers: ReturnType<typeof setTimeout>[] = [];
		books.forEach((book, index) => {
			if (!playingVideoIds[book.id] || !readyVideoIds[book.id]) return;
			timers.push(
				setTimeout(() => {
					const video = videoElements[index];
					if (!video) return;
					video.muted = true;
					if (video.networkState === 0) {
						video.preload = 'auto';
						video.load();
					}
					void video.play().catch(() => {});
				}, 0)
			);
		});
		return () => {
			for (const timer of timers) clearTimeout(timer);
		};
	});
</script>

<svelte:head>
	{#if books[0]?.bgImage}
		<link
			rel="preload"
			as="image"
			href={showcasePreloadHref(books[0].bgImage) ?? resolveMediaUrl(books[0].bgImage)}
			imagesrcset={showcaseSrcset(books[0].bgImage, 'avif')}
			imagesizes="100vw"
			fetchpriority="high"
		/>
	{/if}
</svelte:head>

<div class="absolute inset-0 -z-20 overflow-hidden bg-background">
	{#each books as book, i (book.id)}
		<ShowcaseBackgroundSlide
			{book}
			index={i}
			active={currentIndex === i}
			{isVideoPlaying}
			videoReady={Boolean(readyVideoIds[book.id])}
			videoSrc={videoSrcFor(book)}
			onVideoElement={registerVideoElement}
			onVideoError={() => handleVideoError(book, i)}
			onVideoReady={() => markVideoReady(book, i)}
		/>
	{/each}

	<!-- Gradient overlay tuned for both light and dark modes -->
	<div
		class="pointer-events-none absolute inset-0 bg-linear-to-t from-background/95 via-background/35 to-transparent dark:from-background dark:via-background/60 dark:to-background/10"
	></div>
</div>
