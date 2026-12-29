<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { isMostReplayedPeak, mostReplayedBucketAtPercent } from '$lib/entities/analytics';
	import MostReplayedWave from '$lib/widgets/audio-player/ui/player/most-replayed-wave.svelte';
	import {
		AudioSeekInput,
		AudioSeekThumb,
		AudioSeekTooltip,
		AudioSeekTrack,
		seekMarkerAtPercent,
		seekPercentFromClientX,
		seekPercentFromZoomDrag,
		seekZoomFactorFromDrag,
		type SeekMarker
	} from '$lib/widgets/audio-player/ui/seek-parts';

	interface Props {
		value?: number; // 0–100
		bufferValue?: number; // 0–100
		markers?: SeekMarker[];
		mostReplayed?: number[] | null;
		disabled?: boolean;
		suppressTooltip?: boolean;
		class?: string;
		onValueChange?: (values: number[]) => void;
		onMouseMove?: (e: MouseEvent) => void;
	}

	let {
		value = 0,
		bufferValue = 0,
		markers = [],
		mostReplayed = null,
		disabled = false,
		suppressTooltip = false,
		class: className = '',
		onValueChange,
		onMouseMove
	}: Props = $props();

	function handleInput(next: number) {
		// Keyboard / assistive-technology path. Pointer drags are handled below so
		// the same gesture can be switched to precise (zoomed) seeking mid-drag.
		onValueChange?.([next]);
	}

	let isPointerDown = false;
	let isDragging = $state(false);
	let isHovering = $state(false);
	let hoveredMarker = $state<SeekMarker | null>(null);
	let hoverPercent = $state(0);
	let zoomFactor = $state(1);
	let isZoomed = $state(false);
	let rootEl = $state<HTMLDivElement | null>(null);
	let seekInput = $state<{ focus: (options?: FocusOptions) => void } | null>(null);
	let hoverClientX = $state(0);
	let hoverAnchorTop = $state(0);
	let viewportWidth = $state(0);

	const hasMostReplayed = $derived(Array.isArray(mostReplayed) && mostReplayed.length === 100);
	const hoveredMostReplayedScore = $derived(
		mostReplayed?.[mostReplayedBucketAtPercent(hoverPercent)] ?? 0
	);
	const hoveredMostReplayedPeak = $derived(
		hasMostReplayed && isMostReplayedPeak(hoveredMostReplayedScore)
	);
	const hoverTime = $derived(
		(Math.max(0, Math.min(100, hoverPercent)) / 100) * audioStore.duration
	);
	const currentTime = $derived((Math.max(0, Math.min(100, value)) / 100) * audioStore.duration);
	const seekValueText = $derived(
		strings.player.seekValueText(formatDuration(currentTime), formatDuration(audioStore.duration))
	);
	const isActive = $derived(isDragging || isHovering);

	$effect(() => {
		if (!suppressTooltip) return;
		isHovering = false;
		hoveredMarker = null;
	});

	$effect(() => {
		if (!isHovering && !isDragging) return;
		void hoverPercent;
		void zoomFactor;
		const rootTop = rootEl?.getBoundingClientRect().top;
		if (rootTop != null && rootTop !== hoverAnchorTop) hoverAnchorTop = rootTop;
	});

	let dragPointerId: number | null = null;
	let dragStartY = 0;
	let dragLastPercent = 0;
	let dragBounds = { left: 0, width: 0, top: 0 };
	let zoomAnchorPercent = $state(0);
	let zoomOriginX = 0;

	function endInteraction() {
		if (!isPointerDown && !isDragging) return;
		isPointerDown = false;
		isDragging = false;
		isZoomed = false;
		zoomFactor = 1;
		dragPointerId = null;
		audioStore.endSeek();
		if (typeof window !== 'undefined') {
			window.removeEventListener('pointermove', handleDragMove);
			window.removeEventListener('pointerup', endInteraction, true);
			window.removeEventListener('mouseup', endInteraction, true);
			window.removeEventListener('pointercancel', endInteraction, true);
			window.removeEventListener('touchend', endInteraction, true);
			window.removeEventListener('touchcancel', endInteraction, true);
			window.removeEventListener('blur', endInteraction);
		}
	}

	function beginInteraction() {
		if (isPointerDown) return;
		isPointerDown = true;
		audioStore.beginSeek();
		if (typeof window !== 'undefined') {
			window.addEventListener('pointermove', handleDragMove);
			window.addEventListener('pointerup', endInteraction, true);
			window.addEventListener('mouseup', endInteraction, true);
			window.addEventListener('pointercancel', endInteraction, true);
			window.addEventListener('touchend', endInteraction, true);
			window.addEventListener('touchcancel', endInteraction, true);
			window.addEventListener('blur', endInteraction);
		}
	}

	$effect(() => () => endInteraction());

	function handleDragMove(event: PointerEvent) {
		if (!isPointerDown) return;
		if (dragPointerId !== null && event.pointerId !== dragPointerId) return;
		hoverClientX = event.clientX;
		const factor = seekZoomFactorFromDrag(dragStartY, event.clientY);
		if (!isZoomed && factor <= 1) {
			const percent = seekPercentFromClientX(event.clientX, dragBounds);
			dragLastPercent = percent;
			hoverPercent = percent;
			hoveredMarker = seekMarkerAtPercent(markers, percent);
			onValueChange?.([percent]);
			return;
		}
		if (!isZoomed) {
			isZoomed = true;
			zoomAnchorPercent = dragLastPercent;
			zoomOriginX = event.clientX;
		}
		zoomFactor = Math.max(1, factor);
		const percent = seekPercentFromZoomDrag(
			zoomAnchorPercent,
			zoomOriginX,
			event.clientX,
			dragBounds,
			zoomFactor
		);
		dragLastPercent = percent;
		hoverPercent = percent;
		hoveredMarker = seekMarkerAtPercent(markers, percent);
		onValueChange?.([percent]);
	}

	function handlePointerDown(event: PointerEvent) {
		if (disabled || !rootEl) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.cancelable) event.preventDefault();
		dragPointerId = event.pointerId;
		dragStartY = event.clientY;
		dragBounds = rootEl.getBoundingClientRect();
		hoverClientX = event.clientX;
		hoverAnchorTop = dragBounds.top;
		if (typeof window !== 'undefined') viewportWidth = window.innerWidth;
		const percent = seekPercentFromClientX(event.clientX, dragBounds);
		dragLastPercent = percent;
		hoverPercent = percent;
		zoomFactor = 1;
		isZoomed = false;
		zoomAnchorPercent = percent;
		beginInteraction();
		isDragging = true;
		hoveredMarker = seekMarkerAtPercent(markers, percent);
		onValueChange?.([percent]);
		seekInput?.focus({ preventScroll: true });
	}

	function handleHover(event: MouseEvent) {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		// Do not derive hover from a distance threshold: the bar grows by 4 px on
		// hover, and Safari can re-dispatch hover while that geometry shifts,
		// producing an endless h-1 ↔ h-2 oscillation. Pointer enter/leave on the
		// whole hit area is stable and matches the clickable timeline zone.
		isHovering = true;
		hoverClientX = event.clientX;
		hoverAnchorTop = rect.top;
		if (typeof window !== 'undefined') viewportWidth = window.innerWidth;
		const percent = seekPercentFromClientX(event.clientX, rect);
		hoverPercent = percent;
		hoveredMarker = seekMarkerAtPercent(markers, percent);
	}
</script>

<div
	bind:this={rootEl}
	data-guide="audio-seek"
	class={cn(
		'group relative flex w-full cursor-pointer touch-none items-center select-none',
		hasMostReplayed ? '-mt-2.5 pt-[30px] pb-5' : 'py-5',
		disabled && 'pointer-events-none opacity-50',
		className
	)}
	role="presentation"
	onpointerdown={handlePointerDown}
	onmouseenter={(event) => {
		if (!isPointerDown) handleHover(event);
	}}
	onmousemove={(event) => {
		if (!isPointerDown) handleHover(event);
		onMouseMove?.(event);
	}}
	onmouseleave={() => {
		hoveredMarker = null;
		isHovering = false;
	}}
	data-zoom={isZoomed ? zoomFactor : undefined}
>
	<AudioSeekTrack
		{value}
		{bufferValue}
		{markers}
		{zoomFactor}
		{zoomAnchorPercent}
		{isDragging}
		{isHovering}
	>
		{#snippet overlay()}
			{#if hasMostReplayed && mostReplayed}
				<div
					data-slot="most-replayed-wave-wrap"
					class="pointer-events-none absolute left-0 z-[1] h-5 w-full"
					style="position: absolute; bottom: calc(100% + 10px); left: 0; width: 100%; pointer-events: none; opacity: {isActive
						? 1
						: 0}; transform: scaleY({isActive
						? 1
						: 0.6}); transform-origin: bottom; transition: transform 180ms ease, opacity 150ms ease;"
				>
					<MostReplayedWave buckets={mostReplayed} />
				</div>
			{/if}
		{/snippet}
	</AudioSeekTrack>

	{#if isActive && !suppressTooltip}
		<AudioSeekTooltip
			{hoverTime}
			{hoverPercent}
			{hoveredMostReplayedPeak}
			{isDragging}
			{zoomFactor}
			{hoveredMarker}
			anchorX={hoverClientX}
			anchorTop={hoverAnchorTop}
			{viewportWidth}
		/>
	{/if}

	<AudioSeekThumb {value} {hasMostReplayed} {isDragging} {isHovering} />

	<AudioSeekInput
		bind:this={seekInput}
		{value}
		{disabled}
		ariaValueText={seekValueText}
		onInput={handleInput}
		onChange={endInteraction}
	/>
</div>
