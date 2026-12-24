<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { isMostReplayedPeak, mostReplayedBucketAtPercent } from '$lib/entities/analytics';
	import MostReplayedWave from '$lib/widgets/audio-player/ui/player/most-replayed-wave.svelte';
	import {
		SEEK_THUMB_SIZE_PX,
		seekLeftStyle,
		seekPercentFromClientX,
		seekPercentFromZoomDrag,
		seekZoomFactorFromDrag,
		seekZoomRangePercent
	} from '$lib/widgets/audio-player/ui/player/audio-seek-geometry.js';

	interface SeekMarker {
		id: string;
		percent: number;
		endPercent?: number;
		note?: string;
		kind?: 'bookmark' | 'illustration' | 'moment';
	}

	interface Props {
		value?: number; // 0–100
		bufferValue?: number; // 0–100
		markers?: SeekMarker[];
		mostReplayed?: number[] | null;
		disabled?: boolean;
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
		class: className = '',
		onValueChange,
		onMouseMove
	}: Props = $props();

	const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;
	function handleInput(e: Event & { currentTarget: HTMLInputElement }) {
		// Keyboard / assistive-technology path. Pointer drags are handled below so
		// the same gesture can be switched to precise (zoomed) seeking mid-drag.
		onValueChange?.([Number(e.currentTarget.value)]);
	}

	let isPointerDown = false;
	let isDragging = $state(false);
	let isHovering = $state(false);
	let hoveredMarker = $state<SeekMarker | null>(null);
	let hoverPercent = $state(0);
	let zoomFactor = $state(1);
	let isZoomed = $state(false);
	let rootEl = $state<HTMLDivElement | null>(null);
	let inputEl = $state<HTMLInputElement | null>(null);
	let hoverClientX = $state(0);
	let hoverAnchorTop = $state(0);
	let viewportWidth = $state(0);
	let hoverTooltipEl = $state<HTMLDivElement | null>(null);
	let hoverTooltipWidth = $state(0);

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
	const hoverTooltipLeft = $derived.by(() => {
		const width = hoverTooltipWidth || 240;
		const max = Math.max(8, viewportWidth - width - 8);
		return Math.min(max, Math.max(8, hoverClientX - width / 2));
	});

	$effect(() => {
		if (!isHovering && !isDragging) return;
		const rootTop = rootEl?.getBoundingClientRect().top;
		if (rootTop != null && rootTop !== hoverAnchorTop) hoverAnchorTop = rootTop;
		void hoveredMarker;
		void hoveredMostReplayedPeak;
		void zoomFactor;
		const el = hoverTooltipEl;
		if (!el) return;
		// Top-layer popover escapes the player's overflow/transform clipping in Safari.
		if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
			try {
				el.showPopover();
			} catch {
				// Older browsers without Popover still render the fixed tooltip.
			}
		}
		const width = el.getBoundingClientRect().width;
		if (width !== hoverTooltipWidth) hoverTooltipWidth = width;
	});

	let dragPointerId: number | null = null;
	let dragStartY = 0;
	let dragLastPercent = 0;
	let dragBounds = { left: 0, width: 0, top: 0 };
	let zoomAnchorPercent = $state(0);
	let zoomOriginX = 0;

	function markerAtPercent(percent: number): SeekMarker | null {
		return (
			markers.find((marker) => {
				const end = marker.endPercent ?? marker.percent;
				return percent >= marker.percent - 1 && percent <= end + 1;
			}) ?? null
		);
	}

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
			hoveredMarker = markerAtPercent(percent);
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
		hoveredMarker = markerAtPercent(percent);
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
		hoveredMarker = markerAtPercent(percent);
		onValueChange?.([percent]);
		inputEl?.focus({ preventScroll: true });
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
		hoveredMarker = markerAtPercent(percent);
	}
</script>

<div
	bind:this={rootEl}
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
	<div
		class={cn(
			'relative w-full rounded-full bg-muted/60 transition-all duration-200',
			isDragging || isHovering ? 'h-2' : 'h-1'
		)}
	>
		<div
			class="absolute left-0 h-full w-full origin-left rounded-full bg-muted-foreground/40"
			style="transform: scaleX({Math.max(0, Math.min(100, bufferValue)) / 100})"
		></div>

		<div
			class="absolute left-0 h-full w-full origin-left rounded-full bg-primary"
			style="transform: scaleX({Math.max(0, Math.min(100, value)) / 100})"
		></div>

		{#if zoomFactor > 1}
			{@const zoomRange = seekZoomRangePercent(zoomAnchorPercent, zoomFactor)}
			<span
				data-slot="seek-zoom-window"
				class="pointer-events-none absolute inset-y-0 z-[2] rounded-full bg-background/40 ring-1 ring-primary/70"
				style="left: {seekLeftStyle(
					zoomRange.start
				)}; width: calc((100% - {SEEK_THUMB_SIZE_PX}px) * {(zoomRange.end - zoomRange.start) /
					100})"
			></span>
		{/if}

		{#each markers as marker (marker.id)}
			{@const markerClass =
				marker.kind === 'moment'
					? 'bg-success-500'
					: marker.kind === 'illustration'
						? 'bg-violet-500'
						: 'bg-warning-500'}
			{#if marker.endPercent && marker.endPercent > marker.percent}
				<span
					class="pointer-events-none absolute inset-y-0 bg-warning-400/50"
					style="left: {seekLeftStyle(marker.percent)}; width: {pct(
						marker.endPercent - marker.percent
					)}"
				></span>
			{/if}
			<span
				class={cn(
					'pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.9)]',
					markerClass
				)}
				style="left: {seekLeftStyle(marker.percent)}"
			></span>
			{#if marker.endPercent}
				<span
					class={cn(
						'pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.9)]',
						markerClass
					)}
					style="left: {seekLeftStyle(marker.endPercent)}"
				></span>
			{/if}
		{/each}

		{#if hasMostReplayed && mostReplayed}
			<div
				data-slot="most-replayed-wave-wrap"
				class="pointer-events-none absolute left-0 z-[1] h-5 w-full"
				style="position: absolute; bottom: calc(100% + 10px); left: 0; width: 100%; pointer-events: none; opacity: {isHovering ||
				isDragging
					? 1
					: 0}; transform: scaleY({isHovering || isDragging
					? 1
					: 0.6}); transform-origin: bottom; transition: transform 180ms ease, opacity 150ms ease;"
			>
				<MostReplayedWave buckets={mostReplayed} />
			</div>
		{/if}
	</div>

	{#if isHovering || isDragging}
		<div
			bind:this={hoverTooltipEl}
			popover="manual"
			data-slot={isDragging ? 'seek-drag-tooltip' : 'seek-hover-tooltip'}
			class={cn(
				'pointer-events-none fixed z-[120] m-0 w-max max-w-[calc(100vw-1rem)] rounded-md border bg-popover px-2.5 py-1 text-left text-[11px] font-semibold whitespace-normal text-popover-foreground shadow-lg',
				hoveredMarker ? 'border-warning-500/40' : 'border-border/60'
			)}
			style="left: {hoverTooltipLeft}px; top: {hoverAnchorTop -
				4}px; right: auto; bottom: auto; margin: 0; transform: translateY(-100%);"
			role="presentation"
			aria-hidden="true"
		>
			<div class="flex flex-wrap items-center gap-1.5">
				<span class="font-mono tabular-nums">
					{formatDuration(Math.max(0, hoverTime))}
				</span>
				{#if hoveredMostReplayedPeak}
					<span
						data-slot="most-replayed-label"
						class="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary"
					>
						{strings.player.mostReplayedPeak}
					</span>
				{/if}
				{#if isDragging && zoomFactor > 1}
					<span
						class="rounded bg-primary/15 px-1.5 py-0.5 font-sans text-[10px] text-primary"
						data-slot="seek-zoom-factor">×{zoomFactor.toFixed(1).replace('.0', '')}</span
					>
					<span class="font-sans text-[10px] text-muted-foreground">
						{strings.player.preciseSeek}
					</span>
				{/if}
			</div>
			{#if hoveredMarker}
				<div class="mt-1 max-w-[18rem] font-semibold break-words whitespace-normal">
					{hoveredMarker.note || strings.player.bookmarkFallback}
				</div>
			{/if}
		</div>
	{/if}

	<div
		class={cn(
			'pointer-events-none absolute z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-sm',
			isDragging || isHovering ? 'scale-100 opacity-100' : 'scale-0 opacity-0',
			!isDragging && 'transition-all duration-200'
		)}
		style="left: {seekLeftStyle(value)}; top: {hasMostReplayed
			? isDragging || isHovering
				? '34px'
				: '32px'
			: '50%'}"
	></div>

	<input
		bind:this={inputEl}
		type="range"
		min="0"
		max="100"
		step="0.1"
		{value}
		{disabled}
		aria-label={strings.player.seekAria}
		aria-valuetext={seekValueText}
		aria-orientation="horizontal"
		aria-valuenow={value}
		class="seek-range-input pointer-events-none absolute inset-0 z-20 h-full w-full opacity-0"
		oninput={handleInput}
		onchange={endInteraction}
	/>
</div>

<style>
	/*
	 * The native range stays keyboard-accessible. Pointer drags are handled by the
	 * wrapper so a vertical pull can switch to precise (zoomed) seeking mid-drag;
	 * the invisible thumb keeps the same 14px travel as the visual thumb.
	 */
	.seek-range-input {
		-webkit-appearance: none;
		appearance: none;
		background: transparent;
		border: 0;
		padding: 0;
		margin: 0;
	}

	.seek-range-input::-webkit-slider-runnable-track {
		height: 2px;
		background: transparent;
	}

	.seek-range-input::-webkit-slider-thumb {
		-webkit-appearance: none;
		appearance: none;
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}

	.seek-range-input::-moz-range-track {
		height: 2px;
		background: transparent;
	}

	.seek-range-input::-moz-range-thumb {
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 9999px;
		background: transparent;
	}
</style>
