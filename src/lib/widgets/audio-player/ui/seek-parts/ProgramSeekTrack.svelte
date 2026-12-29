<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import { formatDuration } from '$lib/shared/lib/utils';
	import {
		isBroadcastProgressMarkerReached,
		isBroadcastProgressMarkerRevealed,
		type BroadcastProgressMarker,
		type BroadcastProgramBarRun
	} from '$lib/entities/broadcast';
	import { seekMarkerToneClass } from './seek-markers';
	import { programSeekMarkerLeftPercent, programSeekMarkerSpanPercent } from './program-seek-model';
	import { SEEK_THUMB_SIZE_PX, seekLeftStyle, seekZoomRangePercent } from './seek-geometry';

	interface Props {
		runs: BroadcastProgramBarRun[];
		duration: number;
		markers: BroadcastProgressMarker[];
		safeProgramTime: number;
		displayedTime: number;
		cursorPercent: number;
		hoveredRunId: string | null;
		hoveredMarkerIds: Set<string>;
		spoilersHidden: boolean;
		interactive: boolean;
		zoomFactor?: number;
		zoomAnchorPercent?: number;
		onRangeInput: (value: number) => void;
		onRangeCommit: (value: number) => void;
	}

	let {
		runs,
		duration,
		markers,
		safeProgramTime,
		displayedTime,
		cursorPercent,
		hoveredRunId,
		hoveredMarkerIds,
		spoilersHidden,
		interactive,
		zoomFactor = 1,
		zoomAnchorPercent = 0,
		onRangeInput,
		onRangeCommit
	}: Props = $props();
	const zoomRange = $derived(seekZoomRangePercent(zoomAnchorPercent, zoomFactor));
</script>

<!-- Time scale is flex-proportional by duration: no gap/min-width, or cursor and hover hit-test drift. -->
<div class="relative flex h-1 w-full items-center rounded-full bg-muted">
	{#each runs as run (run.id)}
		{@const isGap = run.kind === 'gap'}
		{@const isHovered = hoveredRunId === run.id}
		<div
			class={cn(
				'min-w-0 shadow-[inset_-1px_0_0_0_var(--color-background)] transition-[height,border-radius] duration-150 ease-out motion-reduce:transition-none',
				isHovered ? 'h-2.5 rounded-[4px]' : 'h-1 rounded-full',
				isGap ? 'program-bar-gap' : 'bg-foreground'
			)}
			style={`flex: ${Math.max(0.0001, run.programEndSeconds - run.programStartSeconds)} 1 0;`}
		></div>
	{/each}
	{#if zoomFactor > 1}
		<span
			data-slot="seek-zoom-window"
			class="pointer-events-none absolute inset-y-0 z-[2] rounded-full bg-background/40 ring-1 ring-primary/70"
			style="left: {seekLeftStyle(
				zoomRange.start
			)}; width: calc((100% - {SEEK_THUMB_SIZE_PX}px) * {(zoomRange.end - zoomRange.start) / 100})"
		></span>
	{/if}

	{#if duration > 0 && markers.length > 0}
		<div class="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
			{#each markers as marker (marker.id)}
				{@const hovered = hoveredMarkerIds.has(marker.id)}
				{@const reached = isBroadcastProgressMarkerReached(marker, safeProgramTime)}
				{@const revealed = isBroadcastProgressMarkerRevealed(
					marker,
					safeProgramTime,
					spoilersHidden
				)}
				{#if marker.endProgramTimeSeconds && marker.endProgramTimeSeconds > marker.programTimeSeconds}
					<span
						class="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-warning-400/25"
						style="left: {programSeekMarkerLeftPercent(
							marker.programTimeSeconds,
							duration
						)}%; width: {programSeekMarkerSpanPercent(marker, duration)}%"
					></span>
				{/if}
				<span
					data-slot="broadcast-program-marker"
					data-kind={marker.kind}
					data-reached={reached ? 'true' : 'false'}
					data-revealed={revealed ? 'true' : 'false'}
					class={cn(
						'pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_1px_var(--color-background)] transition-[height,width,opacity] duration-150',
						seekMarkerToneClass(marker.kind),
						hovered ? 'z-20 w-[3px]' : 'w-[2px]',
						reached ? 'h-3 opacity-100' : 'h-2 opacity-65',
						!revealed && marker.kind !== 'bookmark' ? 'opacity-50 saturate-50' : ''
					)}
					style="left: {programSeekMarkerLeftPercent(marker.programTimeSeconds, duration)}%"
				></span>
			{/each}
		</div>
	{/if}

	{#if interactive}
		<input
			type="range"
			class="absolute inset-0 z-20 h-full w-full cursor-grab opacity-0 active:cursor-grabbing"
			min="0"
			max={Math.max(1, Math.floor(duration))}
			step="1"
			value={Math.floor(displayedTime)}
			aria-label={strings.broadcasts.programBarAria}
			aria-valuetext={`${formatDuration(displayedTime)} / ${formatDuration(duration)}`}
			oninput={(event) => onRangeInput(Number(event.currentTarget.value))}
			onchange={(event) => onRangeCommit(Number(event.currentTarget.value))}
		/>
	{/if}
</div>

{#if duration > 0}
	<span
		class="pointer-events-none absolute top-1/2 z-30 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-warning-400 shadow-[0_0_0_1px_var(--color-warning-400),0_0_14px_var(--color-warning-400)]"
		style="left: {cursorPercent}%"
		aria-hidden="true"
		data-slot="broadcast-seek-cursor"
	></span>
{/if}

<span class="sr-only">{formatDuration(displayedTime)} / {formatDuration(duration)}</span>

<style>
	.program-bar-gap {
		background-color: color-mix(in oklab, var(--color-muted) 70%, transparent);
		background-image: repeating-linear-gradient(
			135deg,
			color-mix(in oklab, var(--color-muted-foreground) 60%, transparent) 0 3px,
			transparent 3px 6px
		);
	}
</style>
