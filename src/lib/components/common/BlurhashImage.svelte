<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { decode } from 'blurhash';
	import { cn } from '$lib/utils';
	import { getMediaUrlCandidates } from '$lib/utils/mirror';
	import { isImageReady, markImageReady } from '$lib/client/image-cache-state';

	interface Props {
		src: string | null | undefined;
		alt: string;
		blurhash?: string | null;
		class?: string;
		imgClass?: string;
		imgStyle?: string;
		width?: number;
		height?: number;
		loading?: 'eager' | 'lazy';
		fetchpriority?: 'high' | 'low' | 'auto';
		decoding?: 'sync' | 'async' | 'auto';
		sizes?: string;
		srcset?: string;
		avifSrcset?: string;
		webpSrcset?: string;
	}

	let {
		src,
		alt,
		blurhash = null,
		class: className,
		imgClass,
		imgStyle,
		width,
		height,
		loading = 'lazy',
		fetchpriority = 'auto',
		decoding = 'async',
		sizes,
		srcset,
		avifSrcset,
		webpSrcset
	}: Props = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	const candidates = $derived(getMediaUrlCandidates(src));
	let candidateIndex = $state(0);
	let imageFailed = $state(false);
	let hasLoadedBefore = $state(
		untrack(() => (typeof window !== 'undefined' && src ? isImageReady(src) : false))
	);
	const resolvedSrc = $derived(candidates[candidateIndex] ?? candidates[0] ?? '');

	$effect(() => {
		void src;
		candidateIndex = 0;
		imageFailed = false;
		hasLoadedBefore = typeof window !== 'undefined' && src ? isImageReady(src) : false;
	});

	onMount(() => {
		if (!hasLoadedBefore && src && typeof caches !== 'undefined') {
			void caches
				.match(src)
				.then((hit) => {
					if (hit) {
						hasLoadedBefore = true;
						markImageReady(src);
					}
				})
				.catch(() => {});
		}
		const retry = () => {
			if (!navigator.onLine || !resolvedSrc) return;
			candidateIndex = 0;
			imageFailed = false;
		};
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	});

	function handleImageError() {
		if (candidateIndex + 1 < candidates.length) {
			candidateIndex += 1;
		} else {
			// Keep the blurhash/placeholder instead of the browser's broken icon.
			imageFailed = true;
		}
	}

	function handleImageLoad() {
		imageFailed = false;
		hasLoadedBefore = true;
		markImageReady(src);
	}

	$effect(() => {
		if (!canvas || !blurhash) return;
		try {
			const pixels = decode(blurhash, 32, 32);
			const context = canvas.getContext('2d');
			if (!context) return;
			const imageData = context.createImageData(32, 32);
			imageData.data.set(pixels);
			context.putImageData(imageData, 0, 0);
		} catch {
			// A malformed hash must not block the actual image.
		}
	});
</script>

<div class={cn('relative overflow-hidden bg-muted', className)}>
	{#if blurhash && (!hasLoadedBefore || imageFailed)}
		<canvas
			bind:this={canvas}
			width={32}
			height={32}
			class="absolute inset-0 h-full w-full object-cover"
			aria-hidden="true"
		></canvas>
	{/if}
	{#if resolvedSrc && !imageFailed}
		<picture class="contents">
			{#if avifSrcset}
				<source type="image/avif" srcset={avifSrcset} {sizes} />
			{/if}
			{#if webpSrcset}
				<source type="image/webp" srcset={webpSrcset} {sizes} />
			{/if}
			<img
				src={resolvedSrc}
				{srcset}
				{alt}
				{width}
				{height}
				{loading}
				{fetchpriority}
				{decoding}
				{sizes}
				onerror={handleImageError}
				onload={handleImageLoad}
				class={cn('absolute inset-0 h-full w-full object-cover', imgClass)}
				style={imgStyle}
			/>
		</picture>
	{/if}
</div>
