<script lang="ts">
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardGuard from './BoardGuard.svelte';

	let { variant = 'compact' }: { variant?: 'compact' | 'stacked' } = $props();
</script>

<div class="shell-case" class:shell-case--stacked={variant === 'stacked'}>
	<Player.AudioPlayer>
		<Player.AudioPlayerControlBar {variant}>
			<BoardGuard>
				{#if variant === 'stacked'}
					<Player.AudioPlayerControlGroup class="justify-center">
						<Player.AudioPlayerSkipBack />
						<Player.AudioPlayerRewind />
						<Player.AudioPlayerPlay />
						<Player.AudioPlayerFastForward />
						<Player.AudioPlayerSkipForward />
					</Player.AudioPlayerControlGroup>
					<Player.AudioPlayerControlGroup class="justify-center">
						<Player.AudioPlayerTimeDisplay />
						<Player.AudioPlayerTimeDisplay remaining={true} />
					</Player.AudioPlayerControlGroup>
				{:else}
					<Player.AudioPlayerTimeDisplay />
					<Player.AudioPlayerControlGroup class="flex-1 justify-center">
						<Player.AudioPlayerSkipBack />
						<Player.AudioPlayerRewind />
						<Player.AudioPlayerPlay />
						<Player.AudioPlayerFastForward />
						<Player.AudioPlayerSkipForward />
					</Player.AudioPlayerControlGroup>
					<Player.AudioPlayerTimeDisplay remaining={true} />
				{/if}
			</BoardGuard>
		</Player.AudioPlayerControlBar>
	</Player.AudioPlayer>
</div>

<style>
	.shell-case {
		width: 560px;
		max-width: 100%;
	}
	.shell-case--stacked {
		width: 420px;
	}
</style>
