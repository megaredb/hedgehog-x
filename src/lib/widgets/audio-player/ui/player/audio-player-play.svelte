<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import { cn } from '$lib/shared/lib/cn';
	import type { ButtonSize, ButtonVariant } from '$lib/shared/ui/button';
	import { PlayStateIcon, playButtonModel } from '$lib/widgets/audio-player/ui/control-parts';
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

	const model = $derived(
		playButtonModel({
			hasTrack: Boolean(audioStore.currentTrack),
			isPlaying: audioStore.isPlaying,
			isLoading: audioStore.isLoading,
			isBuffering: audioStore.isBuffering
		})
	);
</script>

<AudioPlayerButton
	class={cn('group/play', className)}
	dataSlot="audio-play-button"
	disabled={model.disabled}
	label={model.label}
	{size}
	{variant}
	{...rest}
	onclick={(e) => {
		onclick?.(e);
		audioStore.togglePlay();
	}}
>
	<PlayStateIcon loading={model.showSpinner} playing={audioStore.isPlaying} />
</AudioPlayerButton>
