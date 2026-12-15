<script lang="ts">
	import { Rewind } from '@lucide/svelte';
	import { audioStore } from '$lib/audio-store.svelte.js';
	import { htmlAudio } from '$lib/html-audio.js';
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

	const isLiveStream = $derived(htmlAudio.isLive(audioStore.duration));
	const isDisabled = $derived(
		!audioStore.currentTrack || audioStore.currentTime <= 0 || isLiveStream
	);
	const tooltipLabel = $derived(
		isLiveStream ? strings.player.unavailableInLive : strings.player.rewind
	);

	function handleClick() {
		if (!isLiveStream) {
			audioStore.seek(Math.max(audioStore.currentTime - (audioStore.seekStep || 10), 0));
		}
	}
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				class={cn(className)}
				data-slot="audio-rewind-button"
				aria-label={tooltipLabel}
				disabled={isDisabled}
				{size}
				{variant}
				{...rest}
				{...props}
				onclick={(e) => {
					(props as { onclick?: (e: MouseEvent) => void }).onclick?.(e);
					handleClick();
				}}
			>
				<Rewind fill="currentColor" />
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>{tooltipLabel}</Tooltip.Content>
</Tooltip.Root>
