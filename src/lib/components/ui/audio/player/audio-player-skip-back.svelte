<script lang="ts">
	import { SkipBack } from '@lucide/svelte';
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

	const isDisabled = $derived(!audioStore.currentTrack);
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				aria-label={strings.player.prevTrack}
				class={cn(className)}
				data-slot="audio-skip-back-button"
				disabled={isDisabled}
				{size}
				{variant}
				{...rest}
				{...props}
				onclick={(e) => {
					(props as { onclick?: (e: MouseEvent) => void }).onclick?.(e);
					audioStore.previous();
				}}
			>
				<SkipBack fill="currentColor" />
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content sideOffset={4}>{strings.player.prevTrack}</Tooltip.Content>
</Tooltip.Root>
