<script lang="ts">
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardGuard from './BoardGuard.svelte';

	let {
		kind = 'play'
	}: { kind?: 'play' | 'skip-back' | 'skip-forward' | 'rewind' | 'fast-forward' } = $props();
</script>

<BoardGuard>
	{#if kind === 'play'}
		<Player.AudioPlayerPlay />
	{:else if kind === 'skip-back'}
		<Player.AudioPlayerSkipBack />
	{:else if kind === 'skip-forward'}
		<Player.AudioPlayerSkipForward />
	{:else if kind === 'rewind'}
		<Player.AudioPlayerRewind />
	{:else}
		<Player.AudioPlayerFastForward />
	{/if}
</BoardGuard>
