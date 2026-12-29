<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/cn';
	import { formatDuration } from '$lib/shared/lib/utils';
	import SeekTooltip from './SeekTooltip.svelte';
	import type { SeekMarker } from './seek-markers';

	interface Props {
		hoverTime: number;
		hoverPercent: number;
		hoveredMostReplayedPeak: boolean;
		isDragging: boolean;
		zoomFactor: number;
		hoveredMarker: SeekMarker | null;
		anchorX: number;
		anchorTop: number;
		viewportWidth: number;
	}

	let {
		hoverTime,
		hoverPercent,
		hoveredMostReplayedPeak,
		isDragging,
		zoomFactor,
		hoveredMarker,
		anchorX,
		anchorTop,
		viewportWidth
	}: Props = $props();

	const measureKey = $derived(
		`${hoverPercent}|${hoveredMostReplayedPeak}|${isDragging}|${zoomFactor}|${hoveredMarker?.id ?? ''}|${hoveredMarker?.note ?? ''}`
	);
</script>

<SeekTooltip
	{anchorX}
	{anchorTop}
	{viewportWidth}
	offset={4}
	fallbackWidth={240}
	slotName={isDragging ? 'seek-drag-tooltip' : 'seek-hover-tooltip'}
	{measureKey}
	class={cn(
		'rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-normal',
		hoveredMarker ? 'border-warning-500/40' : 'border-border/60'
	)}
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
</SeekTooltip>
