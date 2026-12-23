<script lang="ts">
	import { buildMostReplayedWavePaths } from '$lib/analytics/most-replayed';

	interface Props {
		buckets: number[];
	}

	let { buckets }: Props = $props();
	const gradientId = $props.id();
	const paths = $derived(buildMostReplayedWavePaths(buckets));
</script>

<svg
	data-slot="most-replayed-wave"
	viewBox="0 0 1000 100"
	preserveAspectRatio="none"
	class="block h-full w-full"
	aria-hidden="true"
	focusable="false"
	style="overflow: visible"
>
	<defs>
		<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="rgba(255, 255, 255, 0.3)" />
			<stop offset="100%" stop-color="rgba(255, 255, 255, 0.0)" />
		</linearGradient>
	</defs>
	<path d={paths.fill} fill="url(#{gradientId})" />
	<path
		d={paths.line}
		fill="none"
		stroke="rgba(255, 255, 255, 0.55)"
		stroke-width="1.25"
		vector-effect="non-scaling-stroke"
	/>
</svg>
