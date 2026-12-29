<script lang="ts">
	import { Rewind } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
	import { htmlAudio } from '$lib/entities/audio';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';
	import {
		isRewindDisabled,
		rewindTarget,
		seekButtonLabel
	} from '$lib/widgets/audio-player/ui/control-parts';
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
		isRewindDisabled({
			hasTrack: Boolean(audioStore.currentTrack),
			isLive: isLiveStream,
			currentTime: audioStore.currentTime,
			duration: audioStore.duration
		})
	);
	const tooltipLabel = $derived(seekButtonLabel('rewind', isLiveStream));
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
			audioStore.seek(rewindTarget(audioStore.currentTime, audioStore.seekStep));
		}
	}}
>
	<Rewind fill="currentColor" />
</AudioPlayerButton>
