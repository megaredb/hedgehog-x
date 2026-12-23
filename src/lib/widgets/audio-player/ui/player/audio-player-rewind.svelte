<script lang="ts">
	import { Rewind } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import AudioPlayerButton from '$lib/widgets/audio-player/ui/player/audio-player-button.svelte';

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
