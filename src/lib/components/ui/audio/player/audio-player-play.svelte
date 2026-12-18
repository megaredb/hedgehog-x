<script lang="ts">
	import { Loader2, Pause, Play } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { cn } from '$lib/utils.js';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { Button, type ButtonSize, type ButtonVariant } from '$lib/components/ui/button';
	import { strings } from '$lib/constants/strings';

	interface Props {
		class?: string;
		size?: ButtonSize;
		variant?: ButtonVariant;
		onclick?: (e: MouseEvent) => void;
		[key: string]: unknown;
	}

	let { class: className = '', size = 'icon', variant = 'ghost', ...rest }: Props = $props();

	const showSpinner = $derived(audioStore.isLoading || audioStore.isBuffering);
	const isDisabled = $derived(!audioStore.currentTrack);
	const tooltipLabel = $derived(
		showSpinner
			? strings.profile.loadingEllipsis
			: audioStore.isPlaying
				? strings.player.pause
				: strings.player.play
	);

	function handleClick(e: MouseEvent) {
		void e;
		audioStore.togglePlay();
	}
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				aria-label={tooltipLabel}
				class={cn('group/play', className)}
				data-slot="audio-play-button"
				disabled={isDisabled}
				{size}
				{variant}
				{...rest}
				{...props}
				onclick={(e) => {
					(props as { onclick?: (e: MouseEvent) => void }).onclick?.(e);
					handleClick(e);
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
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>{tooltipLabel}</Tooltip.Content>
</Tooltip.Root>
