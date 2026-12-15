<script lang="ts">
	import { SkipForward } from '@lucide/svelte';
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

	const isDisabled = $derived(
		!audioStore.currentTrack ||
			(audioStore.currentQueueIndex === audioStore.queue.length - 1 &&
				audioStore.repeatMode !== 'all')
	);
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				aria-label={strings.player.nextTrack}
				class={cn(className)}
				data-slot="audio-skip-forward-button"
				disabled={isDisabled}
				{size}
				{variant}
				{...rest}
				{...props}
				onclick={(e) => {
					(props as { onclick?: (e: MouseEvent) => void }).onclick?.(e);
					audioStore.next();
				}}
			>
				<SkipForward fill="currentColor" />
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>{strings.player.nextTrack}</Tooltip.Content>
</Tooltip.Root>
