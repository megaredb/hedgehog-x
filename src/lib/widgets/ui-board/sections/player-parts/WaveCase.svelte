<script lang="ts">
	import { isMostReplayedPeak } from '$lib/entities/analytics';
	import * as Player from '$lib/widgets/audio-player/ui/player';

	let { buckets }: { buckets: number[] } = $props();

	const peakCount = $derived(buckets.filter((score) => isMostReplayedPeak(score)).length);
</script>

<div class="wave-case">
	<div class="wave-frame">
		<Player.MostReplayedWave {buckets} />
	</div>
	<p class="wave-caption">100 корзин · 0…1 · пиков ≥ 0.85: {peakCount}</p>
</div>

<style>
	.wave-case {
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: 300px;
	}
	.wave-frame {
		width: 300px;
		height: 56px;
		padding: 6px 2px;
		border-radius: 8px;
		background: #111318;
	}
	.wave-caption {
		font: 500 10px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
</style>
