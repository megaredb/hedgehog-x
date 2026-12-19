<script lang="ts">
	import { onMount } from 'svelte';
	import type { ShowcaseBook } from '$lib/types/showcase';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { getMediaUrlCandidates, resolveMediaUrl } from '$lib/utils/mirror';
	import { reportUnavailableMedia } from '$lib/client/media-error-reporter';
	import { cacheVideoForOffline } from '$lib/client/page-cache';
	import { showcasePreloadHref, showcaseSrcset } from '$lib/client/showcase-image';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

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

	// With preload="auto" the active video can finish loading before Svelte
	// attaches the loadeddata listener. Poll readyState once for that case.
	$effect(() => {
		const index = currentIndex;
		const book = books[index];
		const video = videoElements[index];
		if (!book || !video || readyVideoIds[book.id]) return;
		let cancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const check = () => {
			if (cancelled) return;
			if (video.readyState >= 2) {
				markVideoReady(book, index);
				return;
			}
			timer = setTimeout(check, 100);
		};
		timer = setTimeout(check, 0);
		return () => {
			cancelled = true;
			if (timer) clearTimeout(timer);
		};
	});

	$effect(() => () => {
		for (const timer of revealTimers.values()) clearTimeout(timer);
		revealTimers.clear();
	});

	function sameOriginCandidate(book: ShowcaseBook): string | undefined {
		return getMediaUrlCandidates(book.bgVideo).find((candidate) => {
			if (typeof window === 'undefined') return false;
			return new URL(candidate, window.location.href).origin === window.location.origin;
		});
	}

	function videoSrcFor(book: ShowcaseBook): string {
		const candidates = getMediaUrlCandidates(book.bgVideo);
		const idx = videoCandidateIndices[book.id] ?? 0;
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			const local = sameOriginCandidate(book);
			if (local) return local;
		}
		return candidates[idx] ?? candidates[0] ?? '';
	}

	function handleVideoError(book: ShowcaseBook, index: number) {
		const candidates = getMediaUrlCandidates(book.bgVideo);
		const next = (videoCandidateIndices[book.id] ?? 0) + 1;
		if (next < candidates.length) {
			videoCandidateIndices = { ...videoCandidateIndices, [book.id]: next };
		} else {
			reportUnavailableMedia({
				kind: 'video',
				originalUrl: book.bgVideo,
				attemptedUrls: candidates,
				reason: 'Фоновое видео недоступно по всем зеркалам'
			});
			return;
		}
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
			video.preload = 'metadata';
			video.load();
			if (isVideoPlaying && currentIndex === index) void video.play().catch(() => {});
		}, 100);
	}

	const warmedVideoIds = new SvelteSet<string>();

	/**
	 * bind:this on an array index is not reactive enough to replay after a
	 * reload/remount, so let the action own play/pause for the active slide.
	 */
	function autoplayVideo(node: HTMLVideoElement, enabled: boolean) {
		let active = enabled;
		const play = () => {
			if (!active) return;
			node.muted = true;
			// With preload="none" some browsers reject play() before the source
			// is selected, so kick off loading and retry from the ready events.
			if (node.networkState === 0) {
				node.preload = 'metadata';
				node.load();
			}
			void node.play().catch(() => {
				// A later loadedmetadata/canplay event retries.
			});
		};
		const onReady = () => play();
		node.addEventListener('loadedmetadata', onReady);
		node.addEventListener('loadeddata', onReady);
		node.addEventListener('canplay', onReady);
		play();
		return {
			update(next: boolean) {
				active = next;
				if (active) play();
				else node.pause();
			},
			destroy() {
				node.removeEventListener('loadedmetadata', onReady);
				node.removeEventListener('loadeddata', onReady);
				node.removeEventListener('canplay', onReady);
			}
		};
	}

	// A page restored from the back-forward cache keeps the component state but
	// browsers pause media. The preference is still "on", so resume explicitly
	// instead of waiting for a user gesture that the persisted state never gets.
	onMount(() => {
		const resume = () => {
			if (!isVideoPlaying) return;
			const book = books[currentIndex];
			if (!book || !playingVideoIds[book.id]) return;
			const video = videoElements[currentIndex];
			if (video?.paused) void video.play().catch(() => {});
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
	// the DOM is settled so reload/remount starts playback without a tab switch.
	$effect(() => {
		if (!isVideoPlaying) return;
		const book = books[currentIndex];
		if (!book || !playingVideoIds[book.id] || !readyVideoIds[book.id]) return;
		const timer = setTimeout(() => {
			const video = videoElements[currentIndex];
			if (!video) return;
			video.muted = true;
			if (video.networkState === 0) {
				video.preload = 'metadata';
				video.load();
			}
			void video.play().catch(() => {});
		}, 0);
		return () => clearTimeout(timer);
	});

	// Never compete with LCP: cache the video only after the user starts it.
	$effect(() => {
		if (!isVideoPlaying) return;
		const book = books[currentIndex];
		if (!book?.bgVideo || warmedVideoIds.has(book.id)) return;
		warmedVideoIds.add(book.id);
		const local = sameOriginCandidate(book);
		const [first] = getMediaUrlCandidates(book.bgVideo);
		if (local ?? first) void cacheVideoForOffline(local ?? first);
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
		<!-- Background & video container with crossfade transition -->
		<div
			class="absolute inset-0"
			class:opacity-100={currentIndex === i}
			class:opacity-0={currentIndex !== i}
			inert={currentIndex !== i}
		>
			<!-- Background image -->
			{#if book.bgImage || book.bgBlurhash}
				<BlurhashImage
					src={book.bgImage}
					blurhash={book.bgBlurhash}
					alt=""
					loading={i === 0 ? 'eager' : 'lazy'}
					fetchpriority={i === 0 ? 'high' : 'auto'}
					decoding="async"
					sizes="100vw"
					avifSrcset={showcaseSrcset(book.bgImage, 'avif')}
					webpSrcset={showcaseSrcset(book.bgImage, 'webp')}
					class="absolute inset-0"
					imgClass="showcase-home-image"
					imgStyle={`--home-image-portrait: ${book.bgImagePortraitX ?? 50}% ${book.bgImagePortraitY ?? 50}%; --home-image-landscape: ${book.bgImageLandscapeX ?? 50}% ${book.bgImageLandscapeY ?? 50}%;`}
				/>
			{:else if !book.bgVideo}
				<div
					class="absolute inset-0 bg-linear-to-br from-primary/30 via-background to-background"
				></div>
			{/if}

			<!-- Background video -->
			{#if book.bgVideo}
				<video
					bind:this={videoElements[i]}
					use:autoplayVideo={isVideoPlaying &&
						currentIndex === i &&
						Boolean(playingVideoIds[book.id])}
					src={videoSrcFor(book)}
					onerror={() => handleVideoError(book, i)}
					onloadeddata={() => markVideoReady(book, i)}
					onplaying={() => markVideoReady(book, i)}
					onended={() => {
						const node = videoElements[i];
						if (!node) return;
						node.currentTime = 0;
						if (isVideoPlaying && currentIndex === i) void node.play().catch(() => {});
					}}
					preload={isVideoPlaying && currentIndex === i ? 'auto' : 'none'}
					loop
					muted
					playsinline
					class="showcase-home-video absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
					style={`--home-video-portrait: ${book.bgVideoPortraitX ?? 50}% ${book.bgVideoPortraitY ?? 50}%; --home-video-landscape: ${book.bgVideoLandscapeX ?? 50}% ${book.bgVideoLandscapeY ?? 50}%;`}
					class:opacity-100={isVideoPlaying && currentIndex === i && readyVideoIds[book.id]}
					class:opacity-0={!(isVideoPlaying && currentIndex === i && readyVideoIds[book.id])}
				></video>
			{/if}
		</div>
	{/each}

	<!-- Gradient overlay tuned for both light and dark modes -->
	<div
		class="pointer-events-none absolute inset-0 bg-linear-to-t from-background/95 via-background/35 to-transparent dark:from-background dark:via-background/60 dark:to-background/10"
	></div>
</div>
