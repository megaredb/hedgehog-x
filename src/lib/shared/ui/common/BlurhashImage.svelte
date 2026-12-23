<script lang="ts">
	import { onMount } from 'svelte';
	import { decode } from 'blurhash';
	import { cn } from '$lib/shared/lib/utils';
	import { getImageUrlCandidates } from '$lib/shared/lib/utils/mirror';
	import { isImageReady, markImageReady } from '$lib/shared/lib/image-cache-state';
	import { reportUnavailableMedia } from '$lib/shared/lib/media-error-reporter';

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
	let imgEl = $state<HTMLImageElement | null>(null);
	const candidates = $derived(getImageUrlCandidates(src));
	let candidateIndex = $derived.by(() => {
		void src;
		return 0;
	});
	let imageFailed = $derived.by(() => {
		void src;
		return false;
	});
	let lastHandledErrorIndex = $derived.by(() => {
		void src;
		return -1;
	});
	let hasLoadedBefore = $derived(typeof window !== 'undefined' && src ? isImageReady(src) : false);
	const resolvedSrc = $derived(candidates[candidateIndex] ?? candidates[0] ?? '');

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
			lastHandledErrorIndex = -1;
			imageFailed = false;
		};
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	});

	function handleImageError() {
		if (lastHandledErrorIndex === candidateIndex) return;
		lastHandledErrorIndex = candidateIndex;
		if (candidateIndex + 1 < candidates.length) {
			candidateIndex += 1;
		} else {
			// Keep the blurhash/placeholder instead of the browser's broken icon.
			imageFailed = true;
			reportUnavailableMedia({
				kind: 'image',
				originalUrl: src,
				attemptedUrls: candidates,
				reason: 'Все зеркала изображения не ответили'
			});
		}
	}

	function handleImageLoad() {
		imageFailed = false;
		hasLoadedBefore = true;
		markImageReady(src);
	}

	// Recover from images that finished failing or loading during SSR before
	// Svelte attached onerror/onload event listeners.
	$effect(() => {
		const el = imgEl;
		const currentIdx = candidateIndex;
		const currentSrc = resolvedSrc;
		if (!el || !currentSrc || imageFailed) return;
		if (el.complete) {
			if (el.naturalWidth > 0) {
				handleImageLoad();
			} else if (el.getAttribute('src') === currentSrc && lastHandledErrorIndex !== currentIdx) {
				handleImageError();
			}
		}
	});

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
				bind:this={imgEl}
				data-managed-fallback=""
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
