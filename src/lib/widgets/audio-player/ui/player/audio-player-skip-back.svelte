<script lang="ts">
	import { SkipBack } from '@lucide/svelte';
	import { audioStore } from '$lib/features/audio-player';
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

	const isDisabled = $derived(!audioStore.currentTrack);
</script>

<AudioPlayerButton
	class={className}
	dataSlot="audio-skip-back-button"
	label={strings.player.prevTrack}
	disabled={isDisabled}
	{size}
	{variant}
	{...rest}
	onclick={(e) => {
		onclick?.(e);
		audioStore.previous();
	}}
>
	<SkipBack fill="currentColor" />
</AudioPlayerButton>
