<script lang="ts">
	import { X } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { strings } from '$lib/shared/constants';
	import { formatPlaybackRate } from '$lib/shared/settings';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';

	const SPEED_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

	interface Props {
		open: boolean;
		playbackRate: number;
		onSelect: (rate: number) => void;
		onClose: () => void;
	}

	let { open, playbackRate, onSelect, onClose }: Props = $props();
	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});
</script>

{#if open}
	{#if compact}
		<BottomDrawer
			{open}
			title={strings.player.speedLabel}
			onCloseRequest={onClose}
			onResizeClose={onClose}
		>
			<div class="grid grid-cols-3 gap-2">
				{#each SPEED_RATES as rate (rate)}
					<button
						type="button"
						aria-pressed={Math.abs(playbackRate - rate) < 0.01}
						class="flex min-h-12 cursor-pointer items-center justify-center rounded-xl font-mono text-sm font-medium tabular-nums transition {Math.abs(
							playbackRate - rate
						) < 0.01
							? 'bg-primary text-primary-foreground shadow-sm'
							: 'bg-muted/70 text-foreground hover:bg-muted'}"
						onclick={() => onSelect(rate)}
					>
						{formatPlaybackRate(rate)}
					</button>
				{/each}
			</div>
		</BottomDrawer>
	{:else}
		<div
			class="absolute inset-x-0 bottom-full z-30 mb-2 rounded-2xl border border-border/70 bg-popover/95 p-3 shadow-xl backdrop-blur-md"
			transition:fly={{ y: 8, duration: 150 }}
		>
			<div class="mb-2 flex items-center justify-between gap-2">
				<span class="text-xs font-semibold text-foreground">
					{strings.player.speedLabel}
				</span>
				<button
					type="button"
					class="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					aria-label={strings.common.close}
					onclick={onClose}
				>
					<X class="h-3.5 w-3.5" />
				</button>
			</div>
			<div class="grid grid-cols-6 gap-1.5">
				{#each SPEED_RATES as rate (rate)}
					<button
						type="button"
						aria-pressed={Math.abs(playbackRate - rate) < 0.01}
						class="flex min-h-10 cursor-pointer items-center justify-center rounded-xl font-mono text-xs font-medium tabular-nums transition {Math.abs(
							playbackRate - rate
						) < 0.01
							? 'bg-primary text-primary-foreground shadow-sm'
							: 'bg-muted/70 text-foreground hover:bg-muted'}"
						onclick={() => onSelect(rate)}
					>
						{formatPlaybackRate(rate)}
					</button>
				{/each}
			</div>
		</div>
	{/if}
{/if}
