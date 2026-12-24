<script lang="ts">
	import { onMount } from 'svelte';
	import { decode } from 'blurhash';
	import { cn } from '$lib/shared/lib/utils';
	import { getImageUrlCandidates } from '$lib/shared/lib/utils';
	import { isImageReady, markImageReady } from '$lib/shared/lib/image-cache-state';
	import { reportUnavailableMedia } from '$lib/shared/lib/media-error-reporter';
	import {
		advanceImageAttempt,
		imageAttemptSucceeded,
		initialImageAttempt,
		type ImageAttempt
	} from './image-fallback';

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
	// Recompute a fresh attempt whenever the source changes.
	let attempt = $derived.by<ImageAttempt>(() => {
		void src;
		return initialImageAttempt();
	});
	let hasLoadedBefore = $derived(typeof window !== 'undefined' && src ? isImageReady(src) : false);
	const resolvedSrc = $derived(candidates[attempt.candidateIndex] ?? candidates[0] ?? '');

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
			attempt = initialImageAttempt();
		};
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	});

	function handleImageError() {
		const next = advanceImageAttempt(attempt, candidates.length);
		if (next === attempt) return;
		attempt = next;
		if (next.failed) {
			// Keep the blurhash/placeholder instead of the browser's broken icon.
			reportUnavailableMedia({
				kind: 'image',
				originalUrl: src,
				attemptedUrls: candidates,
				reason: 'Все зеркала изображения не ответили'
			});
		}
	}

	function handleImageLoad() {
		attempt = imageAttemptSucceeded(attempt);
		hasLoadedBefore = true;
		markImageReady(src);
	}

	// Recover from images that finished failing or loading during SSR before
	// Svelte attached onerror/onload event listeners.
	$effect(() => {
		const el = imgEl;
		const currentIdx = attempt.candidateIndex;
		const currentSrc = resolvedSrc;
		if (!el || !currentSrc || attempt.failed) return;
		if (el.complete) {
			if (el.naturalWidth > 0) {
				handleImageLoad();
			} else if (
				el.getAttribute('src') === currentSrc &&
				attempt.handledErrorIndex !== currentIdx
			) {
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
	{#if blurhash && (!hasLoadedBefore || attempt.failed)}
		<canvas
			bind:this={canvas}
			width={32}
			height={32}
			class="absolute inset-0 h-full w-full object-cover"
			aria-hidden="true"
		></canvas>
	{/if}
	{#if resolvedSrc && !attempt.failed}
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
