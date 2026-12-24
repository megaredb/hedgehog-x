<script lang="ts">
	import { resolve } from '$app/paths';
	import { ImageOff } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { adminStrings } from '$lib/shared/constants';
	import MediaUnavailableEntry from './MediaUnavailableEntry.svelte';
	import type { MediaUnavailableEntryData } from './media-unavailable';

	let { count, entries }: { count: number; entries: MediaUnavailableEntryData[] } = $props();

	let showUnavailable = $state(false);
</script>

<Card class={count > 0 ? 'border-rose-500/40' : 'border-border/60'}>
	<CardHeader class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="min-w-0">
			<CardTitle class="flex flex-wrap items-center gap-2 text-sm">
				<ImageOff class="h-4 w-4 {count > 0 ? 'text-rose-500' : 'text-muted-foreground'}" />
				{adminStrings.mediaUnavailableTitle}
				<Badge variant={count > 0 ? 'destructive' : 'secondary'}>{count}</Badge>
			</CardTitle>
			<CardDescription class="mt-0.5 text-xs">{adminStrings.mediaUnavailableDesc}</CardDescription>
		</div>
		<div class="flex shrink-0 flex-wrap items-center gap-1.5">
			{#if entries.length > 0}
				<Button
					type="button"
					variant="outline"
					size="sm"
					aria-expanded={showUnavailable}
					aria-controls={showUnavailable ? 'media-unavailable-list' : undefined}
					onclick={() => (showUnavailable = !showUnavailable)}
				>
					{showUnavailable ? adminStrings.mediaUnavailableHide : adminStrings.mediaUnavailableShow}
				</Button>
			{/if}
			<Button
				href="{resolve('/admin/errors')}?source=media&status=open"
				variant="ghost"
				size="sm"
				class="shrink-0"
			>
				{adminStrings.mediaUnavailableAllLink}
			</Button>
		</div>
	</CardHeader>
	{#if showUnavailable && entries.length > 0}
		<CardContent id="media-unavailable-list" class="space-y-2.5 border-t border-border/50 pt-3">
			{#each entries as entry (entry.id)}
				<MediaUnavailableEntry {entry} />
			{/each}
			{#if count > entries.length}
				<p class="text-xs text-muted-foreground">
					{adminStrings.mediaUnavailableMore(entries.length, count)}
				</p>
			{/if}
		</CardContent>
	{:else if entries.length === 0}
		<CardContent class="pt-0">
			<p class="text-xs text-muted-foreground">{adminStrings.mediaUnavailableEmpty}</p>
		</CardContent>
	{/if}
</Card>
