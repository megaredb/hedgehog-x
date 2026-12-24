<script lang="ts">
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardGuard from './BoardGuard.svelte';
	import type { SeekMarker } from './fixtures';

	let {
		markers = [],
		mostReplayed = null
	}: { markers?: SeekMarker[]; mostReplayed?: number[] | null } = $props();
</script>

<BoardGuard>
	<div class="seekbar-case">
		<Player.AudioPlayerSeekBar {markers} {mostReplayed} />
	</div>
</BoardGuard>

<style>
	.seekbar-case {
		width: 560px;
		max-width: 100%;
		padding: 0 18px;
		border-radius: 10px;
		background: #111318;
	}
</style>
