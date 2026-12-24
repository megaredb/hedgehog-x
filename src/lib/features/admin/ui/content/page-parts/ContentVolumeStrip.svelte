<script lang="ts">
	import { ArrowDown, ArrowUp, Layers, Plus } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import type { AdminBook, AdminVolume } from '../types';
	import {
		VOLUME_SORT_OPTIONS,
		scrollSelectedIntoView,
		type SortDirection,
		type VolumeSort
	} from './content-page';
	import ContentVolumeCard from './ContentVolumeCard.svelte';

	let {
		volumes,
		selectedBook,
		selectedVolumeId,
		sort,
		direction,
		onSortChange,
		onToggleDirection,
		onNew,
		onSelect,
		onOpenCover
	}: {
		volumes: AdminVolume[];
		selectedBook: AdminBook;
		selectedVolumeId: string | null;
		sort: VolumeSort;
		direction: SortDirection;
		onSortChange: (sort: VolumeSort) => void;
		onToggleDirection: () => void;
		onNew: () => void;
		onSelect: (volumeId: string) => void;
		onOpenCover: (volume: AdminVolume) => void;
	} = $props();

	let volumeScroller = $state<HTMLDivElement | null>(null);

	$effect(() => {
		scrollSelectedIntoView(volumeScroller, 'data-volume-id', selectedVolumeId ?? undefined);
	});
</script>

<section class="space-y-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="flex items-center gap-2 text-sm font-semibold">
			<Layers class="h-4 w-4 text-primary" />
			{adminStrings.contentVolumesLabel}
			<span class="font-mono text-xs text-muted-foreground">({volumes.length})</span>
		</h2>
		<div class="flex flex-wrap items-center justify-end gap-1.5">
			<select
				value={sort}
				onchange={(event) => onSortChange(event.currentTarget.value as VolumeSort)}
				aria-label={adminStrings.contentSortVolumesAria}
				class="flex h-8 rounded-md border border-input bg-background px-2 text-xs shadow-xs"
			>
				{#each VOLUME_SORT_OPTIONS as option (option.value)}
					<option value={option.value}>{option.label}</option>
				{/each}
			</select>
			<Button
				size="icon-sm"
				variant="outline"
				title={direction === 'asc'
					? adminStrings.contentVolumesAsc
					: adminStrings.contentVolumesDesc}
				aria-label={direction === 'asc'
					? adminStrings.contentVolumesAsc
					: adminStrings.contentVolumesDesc}
				onclick={onToggleDirection}
			>
				{#if direction === 'asc'}
					<ArrowUp class="h-3.5 w-3.5" />
				{:else}
					<ArrowDown class="h-3.5 w-3.5" />
				{/if}
			</Button>
			<Button size="sm" variant="outline" class="gap-1.5" onclick={onNew}>
				<Plus class="h-3.5 w-3.5" />
				{adminStrings.newVolumeTitle}
			</Button>
		</div>
	</div>

	{#if volumes.length === 0}
		<div class="rounded-xl border border-dashed border-border/60 p-6 text-center">
			<p class="text-sm font-medium">
				{adminStrings.contentBookNoVolumesPrefix}{selectedBook.title}{adminStrings.contentBookNoVolumesSuffix}
			</p>
			<p class="mt-1 text-xs text-muted-foreground">
				{adminStrings.contentBookNoVolumesHint}
			</p>
			<Button size="sm" class="mt-3 gap-1.5" onclick={onNew}>
				<Plus class="h-4 w-4" />
				{adminStrings.volumeCreateBtn}
			</Button>
		</div>
	{:else}
		<div bind:this={volumeScroller} class="admin-scrollbar-visible flex gap-2 overflow-x-auto pb-2">
			{#each volumes as volume (volume.id)}
				<ContentVolumeCard
					{volume}
					bookId={selectedBook.id}
					selected={selectedVolumeId === volume.id}
					onSelect={() => onSelect(volume.id)}
					onOpenCover={() => onOpenCover(volume)}
				/>
			{/each}
		</div>
	{/if}
</section>
