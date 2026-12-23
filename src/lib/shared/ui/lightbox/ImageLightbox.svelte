<script lang="ts">
	import { X, ZoomIn, ZoomOut, RotateCcw } from '@lucide/svelte';
	import { fade, scale } from 'svelte/transition';
	import { Button } from '$lib/shared/ui/button';
	import { Portal } from 'bits-ui';
	import { strings } from '$lib/shared/constants/strings';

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
		return [value];
	}

	let {
		open = $bindable(false),
		src,
		alt = strings.ui.imageFallbackAlt,
		caption = null,
		getCandidates = defaultCandidates,
		onError
	}: Props = $props();

	const MIN_ZOOM = 1;
	const MAX_ZOOM = 5;

	const candidates = $derived(getCandidates(src));
	let candidateIndex = $derived.by(() => {
		void src;
		return 0;
	});
	const resolvedSrc = $derived(candidates[candidateIndex] ?? src);

	function handleImageError() {
		if (candidateIndex + 1 < candidates.length) {
			candidateIndex += 1;
		} else {
			onError?.({ originalUrl: src, attemptedUrls: candidates });
		}
	}

	let zoom = $state(1);
	let panX = $state(0);
	let panY = $state(0);
	let isDragging = $state(false);
	let isWheeling = $state(false);
	let startDragX = 0;
	let startDragY = 0;
	let movedDuringDrag = false;
	let wheelTimer: ReturnType<typeof setTimeout> | null = null;

	// Touch pinch state
	let initialTouchDistance = 0;
	let initialZoom = 1;
	let initialPanX = 0;
	let initialPanY = 0;
	let initialPinchMidX = 0;
	let initialPinchMidY = 0;

	let dialogEl = $state<HTMLDivElement | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	let previousFocus: HTMLElement | null = null;
	let wasOpen = false;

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

	function resetZoom() {
		zoom = 1;
		panX = 0;
		panY = 0;
	}

	function close() {
		open = false;
	}

	/** Zooms toward a viewport coordinate (clientX, clientY), keeping that image pixel under the pointer. */
	function zoomAtPoint(nextZoomRaw: number, clientX?: number, clientY?: number) {
		const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomRaw));
		if (nextZoom <= MIN_ZOOM) {
			zoom = MIN_ZOOM;
			panX = 0;
			panY = 0;
			return;
		}
		if (stageEl && clientX !== undefined && clientY !== undefined) {
			const rect = stageEl.getBoundingClientRect();
			const mx = clientX - (rect.left + rect.width / 2);
			const my = clientY - (rect.top + rect.height / 2);
			const ratio = nextZoom / zoom;
			panX = mx - (mx - panX) * ratio;
			panY = my - (my - panY) * ratio;
		}
		zoom = nextZoom;
	}

	function handleZoomIn() {
		zoomAtPoint(zoom + 0.5);
	}

	function handleZoomOut() {
		zoomAtPoint(zoom - 0.5);
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		isWheeling = true;
		if (wheelTimer) clearTimeout(wheelTimer);
		wheelTimer = setTimeout(() => {
			isWheeling = false;
		}, 120);
		const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
		zoomAtPoint(zoom * factor, e.clientX, e.clientY);
	}

	function handleDoubleClick(e: MouseEvent) {
		e.stopPropagation();
		if (zoom > 1.05) {
			resetZoom();
		} else {
			zoomAtPoint(2.25, e.clientX, e.clientY);
		}
	}

	function handleMouseDown(e: MouseEvent) {
		if (e.button !== 0 || zoom <= 1) return;
		e.preventDefault();
		isDragging = true;
		movedDuringDrag = false;
		startDragX = e.clientX - panX;
		startDragY = e.clientY - panY;
	}

	function handleMouseMove(e: MouseEvent) {
		if (!isDragging) return;
		const nextX = e.clientX - startDragX;
		const nextY = e.clientY - startDragY;
		if (Math.abs(nextX - panX) > 2 || Math.abs(nextY - panY) > 2) {
			movedDuringDrag = true;
		}
		panX = nextX;
		panY = nextY;
	}

	function handleMouseUp() {
		isDragging = false;
	}

	function handleTouchStart(e: TouchEvent) {
		if (e.touches.length === 2 && stageEl) {
			const dx = e.touches[0].clientX - e.touches[1].clientX;
			const dy = e.touches[0].clientY - e.touches[1].clientY;
			initialTouchDistance = Math.hypot(dx, dy);
			initialZoom = zoom;
			initialPanX = panX;
			initialPanY = panY;
			const rect = stageEl.getBoundingClientRect();
			initialPinchMidX =
				(e.touches[0].clientX + e.touches[1].clientX) / 2 - (rect.left + rect.width / 2);
			initialPinchMidY =
				(e.touches[0].clientY + e.touches[1].clientY) / 2 - (rect.top + rect.height / 2);
		} else if (e.touches.length === 1 && zoom > 1) {
			isDragging = true;
			startDragX = e.touches[0].clientX - panX;
			startDragY = e.touches[0].clientY - panY;
		}
	}

	function handleTouchMove(e: TouchEvent) {
		if (e.touches.length === 2 && initialTouchDistance > 0 && stageEl) {
			e.preventDefault();
			const dx = e.touches[0].clientX - e.touches[1].clientX;
			const dy = e.touches[0].clientY - e.touches[1].clientY;
			const currentDistance = Math.hypot(dx, dy);
			const nextZoom = Math.min(
				Math.max(initialZoom * (currentDistance / initialTouchDistance), MIN_ZOOM),
				MAX_ZOOM
			);
			if (nextZoom <= MIN_ZOOM) {
				zoom = MIN_ZOOM;
				panX = 0;
				panY = 0;
			} else {
				const rect = stageEl.getBoundingClientRect();
				const curMidX =
					(e.touches[0].clientX + e.touches[1].clientX) / 2 - (rect.left + rect.width / 2);
				const curMidY =
					(e.touches[0].clientY + e.touches[1].clientY) / 2 - (rect.top + rect.height / 2);
				const ratio = nextZoom / initialZoom;
				panX = curMidX - (initialPinchMidX - initialPanX) * ratio;
				panY = curMidY - (initialPinchMidY - initialPanY) * ratio;
				zoom = nextZoom;
			}
		} else if (e.touches.length === 1 && isDragging) {
			panX = e.touches[0].clientX - startDragX;
			panY = e.touches[0].clientY - startDragY;
		}
	}

	function handleTouchEnd(e: TouchEvent) {
		if (e.touches.length < 2) {
			initialTouchDistance = 0;
		}
		if (e.touches.length === 0) {
			isDragging = false;
		}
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
		if (focusable.length === 0) return;
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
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
			onkeydown={(e) => {
				if (e.key === 'Escape') close();
			}}
		>
			<!-- Full-viewport unclipped image stage -->
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<div
				bind:this={stageEl}
				role="application"
				aria-label={strings.ui.imageViewerAria}
				class="fixed inset-0 flex h-[100dvh] w-full items-center justify-center overflow-hidden overscroll-contain"
				onclick={(e) => {
					if (e.target === e.currentTarget && !movedDuringDrag) close();
					movedDuringDrag = false;
				}}
				onkeydown={(e) => {
					if (e.key === 'Escape') close();
				}}
				ondblclick={handleDoubleClick}
				onwheel={handleWheel}
				onmousedown={handleMouseDown}
				onmousemove={handleMouseMove}
				onmouseup={handleMouseUp}
				onmouseleave={handleMouseUp}
				ontouchstart={handleTouchStart}
				ontouchmove={handleTouchMove}
				ontouchend={handleTouchEnd}
			>
				<img
					data-managed-fallback=""
					src={resolvedSrc}
					{alt}
					onerror={handleImageError}
					class="max-h-[92vh] max-w-[96vw] object-contain select-none {isDragging || isWheeling
						? 'transition-none'
						: 'transition-transform duration-150 ease-out'}"
					style="transform: translate3d({panX}px, {panY}px, 0px) scale({zoom}); transform-origin: center center; cursor: {zoom >
					1
						? isDragging
							? 'grabbing'
							: 'grab'
						: 'zoom-in'}; will-change: transform;"
					transition:scale={{ duration: 200, start: 0.95 }}
					draggable="false"
				/>
			</div>

			<!-- Floating top control bar -->
			<div
				class="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between p-4"
			>
				<div class="pointer-events-auto flex items-center gap-2">
					<Button
						variant="ghost"
						size="icon"
						class="h-9 w-9 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
						onclick={handleZoomIn}
						title={strings.ui.zoomInTitle}
						aria-label={strings.broadcasts.zoomInLabel}
					>
						<ZoomIn class="h-4.5 w-4.5" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						class="h-9 w-9 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
						onclick={handleZoomOut}
						title={strings.ui.zoomOutTitle}
						aria-label={strings.ui.zoomOutAria}
					>
						<ZoomOut class="h-4.5 w-4.5" />
					</Button>
					{#if zoom > 1}
						<Button
							variant="ghost"
							size="sm"
							class="h-9 gap-1.5 rounded-full bg-black/50 px-3 text-xs text-white backdrop-blur-sm hover:bg-black/70"
							onclick={resetZoom}
							title={strings.ui.resetZoomTitle}
						>
							<RotateCcw class="h-3.5 w-3.5" />
							<span>{Math.round(zoom * 100)}%</span>
						</Button>
					{/if}
				</div>

				<Button
					variant="ghost"
					size="icon"
					class="pointer-events-auto h-9 w-9 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-black/70"
					onclick={close}
					title={strings.ui.closeEscTitle}
					aria-label={strings.common.close}
				>
					<X class="h-5 w-5" />
				</Button>
			</div>

			<!-- Floating caption -->
			{#if caption}
				<div class="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center p-4 pb-6">
					<p
						class="pointer-events-auto max-w-xl rounded-lg bg-black/65 px-4 py-2 text-center text-sm text-white/95 backdrop-blur-sm"
					>
						{caption}
					</p>
				</div>
			{/if}
		</div>
	</Portal>
{/if}
