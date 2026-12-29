<script lang="ts">
	import { scale } from 'svelte/transition';
	import { strings } from '$lib/shared/constants';
	import {
		LIGHTBOX_DOUBLE_CLICK_ZOOM,
		pinchLightboxView,
		resetLightboxView,
		wheelLightboxZoom,
		zoomLightboxAtPoint,
		type LightboxPoint,
		type LightboxView
	} from './lightbox-utils';

	interface Props {
		src: string;
		alt: string;
		zoom?: number;
		panX?: number;
		panY?: number;
		onclose: () => void;
		onimageerror: () => void;
	}

	let {
		src,
		alt,
		zoom = $bindable(1),
		panX = $bindable(0),
		panY = $bindable(0),
		onclose,
		onimageerror
	}: Props = $props();

	let stageEl = $state<HTMLDivElement | null>(null);
	let isDragging = $state(false);
	let isWheeling = $state(false);

	let startDragX = 0;
	let startDragY = 0;
	let movedDuringDrag = false;
	let wheelTimer: ReturnType<typeof setTimeout> | null = null;

	// Snapshot taken when a two-finger pinch starts.
	let initialTouchDistance = 0;
	let initialZoom = 1;
	let initialPanX = 0;
	let initialPanY = 0;
	let initialPinchMidX = 0;
	let initialPinchMidY = 0;

	const cursor = $derived(zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in');

	function view(): LightboxView {
		return { zoom, panX, panY };
	}

	function applyView(next: LightboxView) {
		zoom = next.zoom;
		panX = next.panX;
		panY = next.panY;
	}

	function stagePoint(clientX: number, clientY: number): LightboxPoint | null {
		if (!stageEl) return null;
		const rect = stageEl.getBoundingClientRect();
		return {
			x: clientX - (rect.left + rect.width / 2),
			y: clientY - (rect.top + rect.height / 2)
		};
	}

	function touchMidpoint(touches: TouchList): LightboxPoint | null {
		if (!stageEl) return null;
		const rect = stageEl.getBoundingClientRect();
		return {
			x: (touches[0].clientX + touches[1].clientX) / 2 - (rect.left + rect.width / 2),
			y: (touches[0].clientY + touches[1].clientY) / 2 - (rect.top + rect.height / 2)
		};
	}

	function zoomAtPoint(nextZoom: number, clientX?: number, clientY?: number) {
		const point =
			clientX !== undefined && clientY !== undefined ? stagePoint(clientX, clientY) : null;
		applyView(zoomLightboxAtPoint(view(), nextZoom, point));
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		isWheeling = true;
		if (wheelTimer) clearTimeout(wheelTimer);
		wheelTimer = setTimeout(() => {
			isWheeling = false;
		}, 120);
		applyView(wheelLightboxZoom(view(), e.deltaY, stagePoint(e.clientX, e.clientY)));
	}

	function handleDoubleClick(e: MouseEvent) {
		e.stopPropagation();
		if (zoom > 1.05) {
			applyView(resetLightboxView());
		} else {
			zoomAtPoint(LIGHTBOX_DOUBLE_CLICK_ZOOM, e.clientX, e.clientY);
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
			const midpoint = touchMidpoint(e.touches);
			if (!midpoint) return;
			const dx = e.touches[0].clientX - e.touches[1].clientX;
			const dy = e.touches[0].clientY - e.touches[1].clientY;
			initialTouchDistance = Math.hypot(dx, dy);
			initialZoom = zoom;
			initialPanX = panX;
			initialPanY = panY;
			initialPinchMidX = midpoint.x;
			initialPinchMidY = midpoint.y;
		} else if (e.touches.length === 1 && zoom > 1) {
			isDragging = true;
			startDragX = e.touches[0].clientX - panX;
			startDragY = e.touches[0].clientY - panY;
		}
	}

	function handleTouchMove(e: TouchEvent) {
		if (e.touches.length === 2 && initialTouchDistance > 0) {
			const midpoint = touchMidpoint(e.touches);
			if (!midpoint) return;
			e.preventDefault();
			const dx = e.touches[0].clientX - e.touches[1].clientX;
			const dy = e.touches[0].clientY - e.touches[1].clientY;
			applyView(
				pinchLightboxView({
					view: { zoom: initialZoom, panX: initialPanX, panY: initialPanY },
					initialDistance: initialTouchDistance,
					initialMidX: initialPinchMidX,
					initialMidY: initialPinchMidY,
					currentDistance: Math.hypot(dx, dy),
					currentMidX: midpoint.x,
					currentMidY: midpoint.y
				})
			);
		} else if (e.touches.length === 1 && isDragging) {
			panX = e.touches[0].clientX - startDragX;
			panY = e.touches[0].clientY - startDragY;
		}
	}

	function handleTouchEnd(e: TouchEvent) {
		if (e.touches.length < 2) initialTouchDistance = 0;
		if (e.touches.length === 0) isDragging = false;
	}

	function handleClick(e: MouseEvent) {
		if (e.target === e.currentTarget && !movedDuringDrag) onclose();
		movedDuringDrag = false;
	}

	$effect(() => () => {
		if (wheelTimer) clearTimeout(wheelTimer);
	});
</script>

<!-- Full-viewport unclipped image stage -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	bind:this={stageEl}
	role="application"
	aria-label={strings.ui.imageViewerAria}
	class="fixed inset-0 flex h-[100dvh] w-full items-center justify-center overflow-hidden overscroll-contain"
	onclick={handleClick}
	onkeydown={(event) => {
		if (event.key === 'Escape') onclose();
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
		{src}
		{alt}
		onerror={onimageerror}
		transition:scale={{ duration: 200, start: 0.95 }}
		class="max-h-[92vh] max-w-[96vw] object-contain select-none {isDragging || isWheeling
			? 'transition-none'
			: 'transition-transform duration-150 ease-out'}"
		style="transform: translate3d({panX}px, {panY}px, 0px) scale({zoom}); transform-origin: center center; cursor: {cursor}; will-change: transform;"
		draggable="false"
	/>
</div>
