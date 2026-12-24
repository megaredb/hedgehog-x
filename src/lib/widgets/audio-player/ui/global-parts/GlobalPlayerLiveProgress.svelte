<script lang="ts">
	import type { GlobalPlayerSeekMarker } from './global-player-model';

	interface Props {
		progress: number;
		markers?: GlobalPlayerSeekMarker[];
		variant?: 'overlay' | 'drawer';
	}

	let { progress, markers = [], variant = 'overlay' }: Props = $props();
</script>

{#if variant === 'overlay'}
	<div class="relative h-1 w-full overflow-hidden bg-muted">
		<div
			class="h-full w-full origin-left bg-primary"
			style="transform: scaleX({Math.max(0, Math.min(100, progress)) / 100})"
		></div>
		{#each markers as marker (marker.id)}
			<span
				class="absolute top-0 h-full w-0.5 -translate-x-1/2 bg-info-400"
				style="left: {marker.percent}%"
				title={marker.note}
			></span>
		{/each}
	</div>
{:else}
	<div class="relative my-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
		<div
			class="h-full w-full origin-left rounded-full bg-primary"
			style="transform: scaleX({Math.max(0, Math.min(100, progress)) / 100})"
		></div>
	</div>
{/if}
