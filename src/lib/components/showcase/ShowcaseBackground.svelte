<script lang="ts">
	import { onMount } from 'svelte';
	import type { ShowcaseBook } from '$lib/types/showcase';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { getMediaUrlCandidates, resolveMediaUrl } from '$lib/utils/mirror';
	import { cacheVideoForOffline } from '$lib/client/page-cache';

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

	function handleVideoError(book: ShowcaseBook) {
		const candidates = getMediaUrlCandidates(book.bgVideo);
		const next = (videoCandidateIndices[book.id] ?? 0) + 1;
		if (next < candidates.length) {
			videoCandidateIndices = { ...videoCandidateIndices, [book.id]: next };
		}
	}

	// Warm the full video once so the toggle/playback works offline too.
	onMount(() => {
		const warmVideos = () => {
			for (const book of books) {
				if (!book.bgVideo) continue;
				// The same-origin media proxy has a real 200/CORS response and is the
				// only candidate that can be safely replayed by the video element offline.
				const local = sameOriginCandidate(book);
				const [first] = getMediaUrlCandidates(book.bgVideo);
				if (local ?? first) void cacheVideoForOffline(local ?? first);
			}
		};
		// Do not compete with the initial page load for bandwidth.
		const timer = setTimeout(warmVideos, 3000);
		return () => clearTimeout(timer);
	});

	// Play active video and pause inactive videos
	$effect(() => {
		videoElements.forEach((video, index) => {
			if (!video) return;

			if (index === currentIndex && isVideoPlaying) {
				video.play().catch(() => {
					// Ignore browser autoplay restrictions
				});
			} else {
				video.pause();
			}
		});
	});
</script>

<svelte:head>
	{#if books[0]?.bgImage}
		<link rel="preload" as="image" href={resolveMediaUrl(books[0].bgImage)} fetchpriority="high" />
	{/if}
</svelte:head>

<div class="absolute inset-0 -z-20 overflow-hidden bg-background">
	{#each books as book, i (book.id)}
		<!-- Background & video container with crossfade transition -->
		<div
			class="absolute inset-0"
			class:opacity-100={currentIndex === i}
			class:opacity-0={currentIndex !== i}
		>
			<!-- Background image -->
			{#if book.bgImage || book.bgBlurhash}
				<BlurhashImage
					src={book.bgImage}
					blurhash={book.bgBlurhash}
					alt={book.title}
					loading={i === 0 ? 'eager' : 'lazy'}
					fetchpriority={i === 0 ? 'high' : 'auto'}
					decoding="async"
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
					src={videoSrcFor(book)}
					onerror={() => handleVideoError(book)}
					preload="none"
					loop
					muted
					playsinline
					class="showcase-home-video absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
					style={`--home-video-portrait: ${book.bgVideoPortraitX ?? 50}% ${book.bgVideoPortraitY ?? 50}%; --home-video-landscape: ${book.bgVideoLandscapeX ?? 50}% ${book.bgVideoLandscapeY ?? 50}%;`}
					class:opacity-100={isVideoPlaying && currentIndex === i}
					class:opacity-0={!(isVideoPlaying && currentIndex === i)}
				></video>
			{/if}
		</div>
	{/each}

	<!-- Dark gradient overlay for text readability -->
	<div
		class="pointer-events-none absolute inset-0 bg-linear-to-t from-background via-background/60 to-background/10"
	></div>
</div>
