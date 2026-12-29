<script lang="ts">
	import { ExternalLink, Layers } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { adminStrings } from '$lib/shared/constants';
	import { cn } from '$lib/shared/lib/utils';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import type { AdminVolume } from '../types';
	import { contentStatusLabel, contentStatusVariant } from './content-page';

	let {
		volume,
		bookId,
		selected,
		onSelect,
		onOpenCover
	}: {
		volume: AdminVolume;
		bookId: string | null;
		selected: boolean;
		onSelect: () => void;
		onOpenCover: () => void;
	} = $props();
</script>

<div
	data-volume-id={volume.id}
	class={cn(
		'group relative flex w-55 shrink-0 items-center gap-2 rounded-lg border p-2 text-left transition',
		selected
			? 'border-primary bg-primary/5 ring-1 ring-primary/25'
			: 'border-border/50 bg-card hover:border-primary/30'
	)}
>
	<button
		type="button"
		class="absolute inset-0 z-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		aria-label={adminStrings.contentSelectVolumeAria(volume.title)}
		onclick={onSelect}
	></button>
	{#if volume.coverUrl}
		<button
			type="button"
			title={adminStrings.contentOpenCoverTitle}
			class="relative z-10 block h-14 w-10 shrink-0 cursor-zoom-in overflow-hidden rounded border border-border/40 bg-muted"
			onclick={onOpenCover}
		>
			<BlurhashImage
				src={volume.coverUrl}
				alt={volume.title}
				class="h-full w-full object-cover"
				blurhash={volume.blurhash}
			/>
		</button>
	{:else}
		<div
			class="pointer-events-none relative z-10 flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-border/40 bg-muted"
		>
			<Layers class="h-4 w-4 text-muted-foreground" />
		</div>
	{/if}
	<div class="pointer-events-none relative z-10 min-w-0 flex-1">
		<div class="flex items-center justify-between gap-2">
			<span class="font-mono text-[10px] text-muted-foreground">
				{adminStrings.contentVolumePrefix}{volume.volumeNumber ?? '—'}
			</span>
			<Badge variant={contentStatusVariant(volume.status)} class="text-xs">
				{contentStatusLabel(volume.status)}
			</Badge>
		</div>
		<div class="mt-0.5 flex min-w-0 items-center gap-0.5">
			<span class="block min-w-0 truncate text-left text-xs font-semibold group-hover:underline">
				{volume.title}
			</span>
			{#if bookId}
				<Button
					href={resolve(`/books/${bookId}/${volume.id}` as '/')}
					target="_blank"
					rel="noreferrer"
					variant="ghost"
					size="icon-xs"
					class="pointer-events-auto relative z-10 shrink-0 text-muted-foreground"
					title={adminStrings.contentOpenVolumeOnSiteTitle}
					aria-label={adminStrings.contentOpenVolumeOnSiteTitle + ': ' + volume.title}
				>
					<ExternalLink class="h-3 w-3" />
				</Button>
			{/if}
		</div>
		<p class="mt-1 text-[10px] text-muted-foreground">
			{volume.chapterCount}{adminStrings.contentChapterShortSuffix} · {volume.illustrationCount}{adminStrings.contentIllShortSuffix}
		</p>
	</div>
</div>
