<script lang="ts">
	import { Loader2, Pause, Play } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { cn } from '$lib/utils.js';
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

	const showSpinner = $derived(audioStore.isLoading || audioStore.isBuffering);
	const isDisabled = $derived(!audioStore.currentTrack);
	const tooltipLabel = $derived(
		showSpinner
			? strings.profile.loadingEllipsis
			: audioStore.isPlaying
				? strings.player.pause
				: strings.player.play
	);
</script>

<AudioPlayerButton
	class={cn('group/play', className)}
	dataSlot="audio-play-button"
	disabled={isDisabled}
	label={tooltipLabel}
	{size}
	{variant}
	{...rest}
	onclick={(e) => {
		onclick?.(e);
		audioStore.togglePlay();
	}}
>
	{#if showSpinner}
		<Loader2 class="animate-spin group-hover/play:hidden" />
		{#if audioStore.isPlaying}
			<Pause class="hidden group-hover/play:block" fill="currentColor" />
		{:else}
			<Play class="hidden group-hover/play:block" fill="currentColor" />
		{/if}
	{:else if audioStore.isPlaying}
		<Pause fill="currentColor" />
	{:else}
		<Play fill="currentColor" />
	{/if}
</AudioPlayerButton>
