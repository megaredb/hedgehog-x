<script lang="ts">
	import { Disc3, Image as ImageIcon, Layers } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import type { AdminVolume, ContentTab } from '../types';

	let {
		volume,
		activeTab,
		onSelect
	}: {
		volume: AdminVolume;
		activeTab: ContentTab;
		onSelect: (tab: ContentTab) => void;
	} = $props();

	const tabs = $derived([
		{
			value: 'chapters' as const,
			label: adminStrings.contentChaptersLabel,
			count: volume.chapterCount
		},
		{
			value: 'illustrations' as const,
			label: adminStrings.contentIllustrationsLabel,
			count: volume.illustrationCount
		},
		{ value: 'volume' as const, label: adminStrings.contentVolumeTab, count: null }
	]);
</script>

<div class="flex flex-wrap items-center gap-1 rounded-lg bg-muted/60 p-1">
	{#each tabs as tab (tab.value)}
		<button
			type="button"
			class={cn(
				'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition',
				activeTab === tab.value
					? 'bg-background text-foreground shadow-xs'
					: 'text-muted-foreground hover:text-foreground'
			)}
			onclick={() => onSelect(tab.value)}
		>
			{#if tab.value === 'chapters'}
				<Disc3 class="h-3.5 w-3.5" />
			{:else if tab.value === 'illustrations'}
				<ImageIcon class="h-3.5 w-3.5" />
			{:else}
				<Layers class="h-3.5 w-3.5" />
			{/if}
			{tab.label}
			{#if tab.count !== null}
				<span class="font-mono text-[10px] text-muted-foreground">{tab.count}</span>
			{/if}
		</button>
	{/each}
</div>
