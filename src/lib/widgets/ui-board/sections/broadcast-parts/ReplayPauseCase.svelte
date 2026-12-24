<script lang="ts">
	import { onMount } from 'svelte';
	import { audioStore } from '$lib/features/audio-player';
	import BroadcastReplayPausePrompt from '$lib/features/broadcasts/ui/BroadcastReplayPausePrompt.svelte';

	let { remainingSeconds = 18 }: { remainingSeconds?: number } = $props();

	// The prompt has no props and reads audioStore.replayGap. The board injects a
	// demo gap after mount and restores the previous value on unmount.
	onMount(() => {
		const previous = audioStore.replayGap;
		audioStore.replayGap = {
			broadcastId: 'demo-replay',
			programStartSeconds: 1800,
			programEndSeconds: 1920,
			remainingSeconds
		};
		return () => {
			audioStore.replayGap = previous;
		};
	});
</script>

<div class="bc-pause-box">
	<BroadcastReplayPausePrompt />
</div>

<style>
	.bc-pause-box {
		position: relative;
		display: flex;
		align-items: flex-end;
		width: 360px;
		height: 104px;
		overflow: hidden;
		border: 1px dashed var(--border);
		border-radius: 14px;
		background: var(--muted);
	}
	/* The prompt is sticky to a scrolled player viewport; on the board it becomes an
	   absolute bottom-right button of the preview box. */
	.bc-pause-box > :global(div) {
		position: static !important;
	}
</style>
