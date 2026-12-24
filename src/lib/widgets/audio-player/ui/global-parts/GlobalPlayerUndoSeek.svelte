<script lang="ts">
	import { RotateCcw, X } from '@lucide/svelte';
	import { fly } from 'svelte/transition';
	import { strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';

	interface Props {
		variant: 'inline' | 'floating';
		lastSeekFrom: number;
		onUndo: () => void;
		onDismiss: () => void;
	}

	let { variant, lastSeekFrom, onUndo, onDismiss }: Props = $props();
</script>

{#if variant === 'inline'}
	<div
		class="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/40 bg-background/95 px-3 py-1 text-xs font-medium shadow-md backdrop-blur-md"
		transition:fly={{ y: 6, duration: 160 }}
	>
		<RotateCcw class="h-3.5 w-3.5 shrink-0 text-primary" />
		<span class="truncate text-muted-foreground">
			{strings.player.undoSeekTo}
			{formatDuration(lastSeekFrom)}
		</span>
		<button
			type="button"
			class="shrink-0 cursor-pointer font-semibold text-primary hover:underline"
			onclick={onUndo}
		>
			{strings.player.undoSeek}
		</button>
		<button
			type="button"
			class="shrink-0 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
			onclick={onDismiss}
			aria-label={strings.common.close}
		>
			<X class="h-3.5 w-3.5" />
		</button>
	</div>
{:else}
	<div
		class="pointer-events-none sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-200 h-0 w-full"
	>
		<div
			class="pointer-events-auto absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-primary/40 bg-background/95 px-3 py-1 text-xs font-medium whitespace-nowrap shadow-lg backdrop-blur-md"
			transition:fly={{ y: 8, duration: 200 }}
		>
			<RotateCcw class="h-3.5 w-3.5 text-primary" />
			<span class="text-muted-foreground">
				{strings.player.undoSeekTo}
				{formatDuration(lastSeekFrom)}
			</span>
			<button
				type="button"
				class="cursor-pointer font-bold text-primary hover:underline"
				onclick={onUndo}
			>
				{strings.player.undoSeek}
			</button>
			<button
				type="button"
				class="ml-1 cursor-pointer text-muted-foreground hover:text-foreground"
				onclick={onDismiss}
				aria-label={strings.common.close}
			>
				<X class="h-3.5 w-3.5" />
			</button>
		</div>
	</div>
{/if}
