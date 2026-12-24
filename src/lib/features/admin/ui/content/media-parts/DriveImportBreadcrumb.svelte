<script lang="ts">
	import { ChevronRight } from '@lucide/svelte';
	import type { DriveFolderTrailItem } from './drive-import';

	interface Props {
		trail: DriveFolderTrailItem[];
		disabled: boolean;
		onOpen: (index: number) => void;
	}

	let { trail, disabled, onOpen }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-1 text-xs">
	{#each trail as item, index (item.id)}
		{#if index < trail.length - 1}
			<button
				type="button"
				class="rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted"
				{disabled}
				onclick={() => onOpen(index)}
			>
				{item.name}
			</button>
			<ChevronRight class="h-3.5 w-3.5 text-muted-foreground" />
		{:else}
			<span class="font-medium">{item.name}</span>
		{/if}
	{/each}
</div>
