<script lang="ts">
	import { cn } from '$lib/shared/lib/cn';
	import { seekLeftStyle } from './seek-geometry';
	import { seekMarkerSpanPercent, seekMarkerToneClass, type SeekMarker } from './seek-markers';

	interface Props {
		markers: SeekMarker[];
	}

	let { markers }: Props = $props();
</script>

{#each markers as marker (marker.id)}
	{@const markerClass = seekMarkerToneClass(marker.kind)}
	{#if marker.endPercent && marker.endPercent > marker.percent}
		<span
			class="pointer-events-none absolute inset-y-0 bg-warning-400/50"
			style="left: {seekLeftStyle(marker.percent)}; width: {seekMarkerSpanPercent(
				marker.percent,
				marker.endPercent
			)}%"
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
