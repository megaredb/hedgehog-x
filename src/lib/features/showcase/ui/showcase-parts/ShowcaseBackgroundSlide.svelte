<script lang="ts">
	import type { ShowcaseBook } from '$lib/shared/types';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { showcaseSrcset } from '$lib/features/client';
	import { autoplayVideo } from './showcase-video-action';
	import { showcaseImageStyle, showcaseVideoStyle } from './showcase-video';

	let {
		book,
		index,
		active,
		isVideoPlaying,
		videoReady,
		videoSrc,
		onVideoElement,
		onVideoError,
		onVideoReady
	}: {
		book: ShowcaseBook;
		index: number;
		active: boolean;
		isVideoPlaying: boolean;
		videoReady: boolean;
		videoSrc: string;
		onVideoElement: (index: number, element: HTMLVideoElement | null) => void;
		onVideoError: () => void;
		onVideoReady: () => void;
	} = $props();

	let videoEl = $state<HTMLVideoElement | null>(null);
	const videoActive = $derived(isVideoPlaying && active);

	$effect(() => {
		onVideoElement(index, videoEl);
		return () => onVideoElement(index, null);
	});
</script>

<!-- Background & video container: the inactive slides stay mounted for crossfade -->
<div class="absolute inset-0" class:opacity-100={active} class:opacity-0={!active} inert={!active}>
	<!-- Background image -->
	{#if book.bgImage || book.bgBlurhash}
		<BlurhashImage
			src={book.bgImage}
			blurhash={book.bgBlurhash}
			alt=""
			loading={index === 0 ? 'eager' : 'lazy'}
			fetchpriority={index === 0 ? 'high' : 'auto'}
			decoding="async"
			sizes="100vw"
			avifSrcset={showcaseSrcset(book.bgImage, 'avif')}
			webpSrcset={showcaseSrcset(book.bgImage, 'webp')}
			class="absolute inset-0"
			imgClass="showcase-home-image"
			imgStyle={showcaseImageStyle(book)}
		/>
	{:else if !book.bgVideo}
		<div
			class="absolute inset-0 bg-linear-to-br from-primary/30 via-background to-background"
		></div>
	{/if}

	<!-- Background video -->
	{#if book.bgVideo}
		<video
			bind:this={videoEl}
			use:autoplayVideo={videoActive && videoReady}
			src={videoSrc}
			onerror={onVideoError}
			onloadeddata={onVideoReady}
			onplaying={onVideoReady}
			onended={() => {
				const node = videoEl;
				if (!node) return;
				node.currentTime = 0;
				if (videoActive) void node.play().catch(() => {});
			}}
			preload={videoActive ? 'auto' : 'none'}
			loop
			muted
			playsinline
			class="showcase-home-video absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
			style={showcaseVideoStyle(book)}
			class:opacity-100={videoActive && videoReady}
			class:opacity-0={!(videoActive && videoReady)}
		></video>
	{/if}
</div>
