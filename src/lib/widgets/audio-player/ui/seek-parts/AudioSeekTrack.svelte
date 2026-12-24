<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$lib/shared/lib/cn';
	import { SEEK_THUMB_SIZE_PX, seekLeftStyle, seekZoomRangePercent } from './seek-geometry';
	import AudioSeekMarkers from './AudioSeekMarkers.svelte';
	import type { SeekMarker } from './seek-markers';

	interface Props {
		value: number;
		bufferValue: number;
		markers: SeekMarker[];
		zoomFactor: number;
		zoomAnchorPercent: number;
		isDragging: boolean;
		isHovering: boolean;
		/** Extra layer over the track (the board passes the most-replayed wave). */
		overlay?: Snippet;
	}

	let {
		value,
		bufferValue,
		markers,
		zoomFactor,
		zoomAnchorPercent,
		isDragging,
		isHovering,
		overlay
	}: Props = $props();

	const active = $derived(isDragging || isHovering);
	const zoomRange = $derived(seekZoomRangePercent(zoomAnchorPercent, zoomFactor));
</script>

<div
	class={cn(
		'relative w-full rounded-full bg-muted/60 transition-all duration-200',
		active ? 'h-2' : 'h-1'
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
		<span
			data-slot="seek-zoom-window"
			class="pointer-events-none absolute inset-y-0 z-[2] rounded-full bg-background/40 ring-1 ring-primary/70"
			style="left: {seekLeftStyle(
				zoomRange.start
			)}; width: calc((100% - {SEEK_THUMB_SIZE_PX}px) * {(zoomRange.end - zoomRange.start) / 100})"
		></span>
	{/if}

	<AudioSeekMarkers {markers} />

	{#if overlay}
		{@render overlay()}
	{/if}
</div>
