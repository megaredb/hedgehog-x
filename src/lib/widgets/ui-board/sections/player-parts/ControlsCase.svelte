<script lang="ts">
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardGuard from './BoardGuard.svelte';

	let { control = 'volume' }: { control?: 'volume' | 'speed' | 'sleep-timer' } = $props();
</script>

<BoardGuard>
	{#if control === 'volume'}
		<Player.AudioPlayerVolume />
	{:else if control === 'speed'}
		<Player.AudioPlayerSpeed />
	{:else}
		<Player.AudioPlayerSleepTimer />
	{/if}
</BoardGuard>
