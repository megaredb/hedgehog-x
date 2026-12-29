<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { formatPlaybackRate } from '$lib/shared/settings';
	import type { BroadcastProgressMarker } from '$lib/entities/broadcast';
	import type { ProgramSeekTooltipData } from './program-seek-model';
	import ProgramSeekMarkerDetail from './ProgramSeekMarkerDetail.svelte';
	import SeekTooltip from './SeekTooltip.svelte';

	interface Props {
		programTime: number;
		tooltip: ProgramSeekTooltipData;
		hoveredMarkers: BroadcastProgressMarker[];
		hoveredMostReplayedPeak?: boolean;
		aboveMostReplayed?: boolean;
		zoomFactor?: number;
		safeProgramTime: number;
		spoilersHidden: boolean;
		anchorX: number;
		anchorTop: number;
		viewportWidth: number;
	}

	let {
		programTime,
		tooltip,
		hoveredMarkers,
		hoveredMostReplayedPeak = false,
		aboveMostReplayed = false,
		zoomFactor = 1,
		safeProgramTime,
		spoilersHidden,
		anchorX,
		anchorTop,
		viewportWidth
	}: Props = $props();

	const measureKey = $derived(
		[
			programTime,
			safeProgramTime,
			spoilersHidden,
			tooltip.badge,
			tooltip.localTime,
			tooltip.gapDuration,
			tooltip.rate,
			...hoveredMarkers.map((marker) => `${marker.id}:${marker.label}:${marker.caption ?? ''}`)
		].join('|')
	);
</script>

<SeekTooltip
	{anchorX}
	{anchorTop}
	{viewportWidth}
	offset={aboveMostReplayed ? 32 : 8}
	{measureKey}
	class="rounded-[7px] border-border/80 px-2 py-1.5"
>
	<div class="flex items-baseline gap-1.5 leading-none">
		<span class="text-[15px] leading-none font-semibold tabular-nums">
			{formatDuration(programTime)}
		</span>
		<span
			class="text-[9px] leading-none font-semibold tracking-[0.08em] text-muted-foreground uppercase"
		>
			ЭФИР
		</span>
		{#if hoveredMostReplayedPeak}
			<span
				data-slot="most-replayed-label"
				class="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary"
				>{strings.player.mostReplayedPeak}</span
			>
		{/if}
		{#if zoomFactor > 1}
			<span
				data-slot="seek-zoom-factor"
				class="rounded bg-primary/15 px-1.5 py-0.5 font-sans text-[10px] text-primary"
				>×{zoomFactor.toFixed(1).replace('.0', '')}</span
			>
			<span class="font-sans text-[10px] text-muted-foreground">
				{strings.player.preciseSeek}
			</span>
		{/if}
	</div>
	<div class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-none">
		<span
			class="inline-block rounded-[4px] bg-foreground/10 px-1.5 py-0.5 text-[10px] leading-tight font-semibold whitespace-nowrap"
		>
			{tooltip.badge}
		</span>
		{#if tooltip.localTime !== null}
			<span class="text-[11px] leading-none whitespace-nowrap text-muted-foreground tabular-nums">
				{formatDuration(tooltip.localTime)} в главе{#if tooltip.rate !== null}{` · ${formatPlaybackRate(
						tooltip.rate
					)}`}{/if}
			</span>
		{:else if tooltip.gapDuration !== null}
			<span class="text-[11px] leading-none whitespace-nowrap text-muted-foreground tabular-nums">
				{formatDuration(tooltip.gapDuration)}
			</span>
		{/if}
	</div>
	{#if hoveredMarkers.length > 0}
		<div class="mt-2 space-y-1.5 border-t border-border/60 pt-1.5">
			{#each hoveredMarkers as marker (marker.id)}
				<ProgramSeekMarkerDetail {marker} {safeProgramTime} {spoilersHidden} />
			{/each}
		</div>
	{/if}
</SeekTooltip>
