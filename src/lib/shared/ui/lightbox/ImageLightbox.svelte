<script lang="ts">
	import { fade } from 'svelte/transition';
	import { Portal } from 'bits-ui';
	import { strings } from '$lib/shared/constants';
	import { getImageUrlCandidates } from '$lib/shared/lib/utils';
	import { reportUnavailableMedia } from '$lib/shared/lib/media-error-reporter';
	import LightboxCaption from './LightboxCaption.svelte';
	import LightboxStage from './LightboxStage.svelte';
	import LightboxToolbar from './LightboxToolbar.svelte';
	import {
		LIGHTBOX_ZOOM_STEP,
		advanceLightboxCandidate,
		resetLightboxView,
		resolveLightboxTabTarget,
		zoomLightboxAtPoint,
		type LightboxView
	} from './lightbox-utils';

	interface LightboxImageError {
		originalUrl: string;
		attemptedUrls: string[];
	}

	interface Props {
		open: boolean;
		src: string;
		alt?: string;
		caption?: string | null;
		/** Candidate URLs in fallback order. Generic default is the single source URL. */
		getCandidates?: (src: string) => string[];
		/** Called after every candidate URL has failed to load. */
		onError?: (error: LightboxImageError) => void;
	}

	function defaultCandidates(value: string): string[] {
		return getImageUrlCandidates(value);
	}

	function reportLightboxImageError(error: LightboxImageError) {
		reportUnavailableMedia({
			kind: 'image',
			originalUrl: error.originalUrl,
			attemptedUrls: error.attemptedUrls,
			reason: 'Изображение не загрузилось в полноэкранном просмотре'
		});
	}

	let {
		open = $bindable(false),
		src,
		alt = strings.ui.imageFallbackAlt,
		caption = null,
		getCandidates = defaultCandidates,
		onError = reportLightboxImageError
	}: Props = $props();

	const candidates = $derived(getCandidates(src));
	let candidateIndex = $state(0);
	let zoom = $state(1);
	let panX = $state(0);
	let panY = $state(0);
	let dialogEl = $state<HTMLDivElement | null>(null);

	let previousFocus: HTMLElement | null = null;
	let wasOpen = false;

	const resolvedSrc = $derived(candidates[candidateIndex] ?? src);

	$effect(() => {
		// A new source restarts fallback progress and the zoomed viewport.
		void src;
		candidateIndex = 0;
		resetZoom();
	});

	// Single owner of focus: remember the opener while the lightbox is open and
	// restore it on every close path (close(), Escape, parent setting open=false,
	// or unmount), not only when close() is called from inside.
	$effect(() => {
		if (typeof document === 'undefined') return;
		if (!open) {
			resetZoom();
			return;
		}
		wasOpen = true;
		previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		queueMicrotask(() => {
			if (wasOpen) dialogEl?.focus();
		});
		return () => {
			wasOpen = false;
			const target = previousFocus;
			previousFocus = null;
			queueMicrotask(() => {
				if (!wasOpen && target?.isConnected) target.focus();
			});
		};
	});

	function currentView(): LightboxView {
		return { zoom, panX, panY };
	}

	function resetZoom() {
		applyView(resetLightboxView());
	}

	function applyView(next: LightboxView) {
		zoom = next.zoom;
		panX = next.panX;
		panY = next.panY;
	}

	function close() {
		open = false;
	}

	function applyZoom(nextZoom: number) {
		applyView(zoomLightboxAtPoint(currentView(), nextZoom));
	}

	function handleZoomIn() {
		applyZoom(zoom + LIGHTBOX_ZOOM_STEP);
	}

	function handleZoomOut() {
		applyZoom(zoom - LIGHTBOX_ZOOM_STEP);
	}

	function handleImageError() {
		const next = advanceLightboxCandidate(candidateIndex, candidates.length);
		if (next === null) {
			onError?.({ originalUrl: src, attemptedUrls: candidates });
			return;
		}
		candidateIndex = next;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!open) return;
		if (e.key === 'Escape') {
			close();
			return;
		}
		if (e.key !== 'Tab' || !dialogEl) return;
		const focusable = [
			...dialogEl.querySelectorAll<HTMLElement>(
				'button, [href], input, [tabindex]:not([tabindex="-1"])'
			)
		].filter((el) => !el.hasAttribute('disabled'));
		const target = resolveLightboxTabTarget(document.activeElement, focusable, e.shiftKey);
		if (!target) return;
		e.preventDefault();
		target.focus();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<Portal>
		<div
			bind:this={dialogEl}
			role="dialog"
			aria-modal="true"
			aria-label={caption || alt || strings.ui.imageViewerAria}
			tabindex="-1"
			class="fixed inset-0 z-[100] touch-none overscroll-contain bg-black/92 backdrop-blur-md select-none"
			transition:fade={{ duration: 200 }}
		>
			<LightboxStage
				bind:zoom
				bind:panX
				bind:panY
				src={resolvedSrc}
				{alt}
				onclose={close}
				onimageerror={handleImageError}
			/>
			<LightboxToolbar
				{zoom}
				onzoomin={handleZoomIn}
				onzoomout={handleZoomOut}
				onreset={resetZoom}
				onclose={close}
			/>
			{#if caption}
				<LightboxCaption {caption} />
			{/if}
		</div>
	</Portal>
{/if}
