<script lang="ts">
	import { Rewind } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { htmlAudio } from '$lib/html-audio.js';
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

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));
	const isDisabled = $derived(
		!audioStore.currentTrack || audioStore.currentTime <= 0 || isLiveStream
	);
	const tooltipLabel = $derived(
		isLiveStream ? strings.player.unavailableInLive : strings.player.rewind
	);
</script>

<AudioPlayerButton
	class={className}
	dataSlot="audio-rewind-button"
	label={tooltipLabel}
	disabled={isDisabled}
	{size}
	{variant}
	{...rest}
	onclick={(e) => {
		onclick?.(e);
		if (!isLiveStream) {
			audioStore.seek(Math.max(audioStore.currentTime - (audioStore.seekStep || 10), 0));
		}
	}}
>
	<Rewind fill="currentColor" />
</AudioPlayerButton>
