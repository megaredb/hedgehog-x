<script lang="ts">
	import { SkipForward } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import type { ButtonSize, ButtonVariant } from '$lib/components/ui/button';
	import { strings } from '$lib/constants/strings';
	import AudioPlayerButton from './audio-player-button.svelte';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		onclick?: (e: MouseEvent) => void;
		[key: string]: unknown;
	}

	let {
		class: className = '',
		size = 'icon',
		variant = 'ghost',
		onclick,
		...rest
	}: Props = $props();

	const isDisabled = $derived(
		!audioStore.currentTrack ||
			(audioStore.currentQueueIndex === audioStore.queue.length - 1 &&
				audioStore.repeatMode !== 'all')
	);
</script>

<AudioPlayerButton
	class={className}
	dataSlot="audio-skip-forward-button"
	label={strings.player.nextTrack}
	disabled={isDisabled}
	{size}
	{variant}
	{...rest}
	onclick={(e) => {
		onclick?.(e);
		audioStore.next();
	}}
>
	<SkipForward fill="currentColor" />
</AudioPlayerButton>
