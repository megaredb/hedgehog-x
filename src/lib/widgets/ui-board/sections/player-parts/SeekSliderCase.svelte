<script lang="ts">
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardGuard from './BoardGuard.svelte';
	import type { SeekMarker } from './fixtures';

	let {
		value = 0,
		bufferValue = 0,
		markers = [],
		mostReplayed = null,
		disabled = false
	}: {
		value?: number;
		bufferValue?: number;
		markers?: SeekMarker[];
		mostReplayed?: number[] | null;
		disabled?: boolean;
	} = $props();
</script>

<BoardGuard>
	<div class="seek-case">
		<Player.AudioSeekSlider
			class="w-full"
			{value}
			{bufferValue}
			{markers}
			{mostReplayed}
			{disabled}
		/>
	</div>
</BoardGuard>

<style>
	.seek-case {
		width: 560px;
		max-width: 100%;
		padding: 0 18px;
		border-radius: 10px;
		background: #111318;
	}
</style>
