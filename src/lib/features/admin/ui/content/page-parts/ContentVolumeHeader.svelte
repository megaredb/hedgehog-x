<script lang="ts">
	import {
		Archive,
		BookOpen,
		ChevronRight,
		Disc3,
		ExternalLink,
		Image as ImageIcon,
		Layers,
		Pencil
	} from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { adminStrings } from '$lib/shared/constants';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import type { AdminBook, AdminVolume } from '../types';
	import { contentPlural, contentStatusLabel, contentStatusVariant } from './content-page';

	let {
		book,
		volume,
		onOpenCover,
		onEdit
	}: {
		book: AdminBook | null;
		volume: AdminVolume;
		onOpenCover: () => void;
		onEdit: () => void;
	} = $props();
</script>

<Card class="border-border/50">
	<CardContent class="flex flex-col gap-4 p-4 lg:flex-row lg:items-start lg:justify-between">
		<div class="flex min-w-0 items-start gap-3">
			<div class="h-20 w-14 shrink-0 overflow-hidden rounded-md border border-border/40 bg-muted">
				{#if volume.coverUrl}
					<button
						type="button"
						class="group relative h-full w-full cursor-zoom-in"
						title={adminStrings.contentOpenCoverTitle}
						onclick={onOpenCover}
					>
						<BlurhashImage
							src={volume.coverUrl}
							alt={volume.title}
							class="h-full w-full object-cover"
							blurhash={volume.blurhash}
						/>
						<span
							class="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100"
						>
							<ImageIcon class="h-4 w-4" />
						</span>
					</button>
				{:else}
					<div class="flex h-full w-full items-center justify-center">
						<Layers class="h-5 w-5 text-muted-foreground" />
					</div>
				{/if}
			</div>
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
					<BookOpen class="h-3 w-3" />
					<span class="truncate">{book?.title}</span>
					<ChevronRight class="h-3 w-3 shrink-0" />
					<span class="truncate"
						>{adminStrings.contentVolumePrefix}{volume.volumeNumber ?? '—'}</span
					>
				</div>
				<h2 class="mt-1 truncate text-xl font-bold tracking-tight">
					{#if book}
						<a
							href={resolve('/books/[bookId]/[volumeId]', { bookId: book.id, volumeId: volume.id })}
							class="transition hover:underline">{volume.title}</a
						>
					{:else}
						{volume.title}
					{/if}
				</h2>
				<div class="mt-2 flex flex-wrap items-center gap-1.5">
					{#if !volume.published}
						<Badge variant="secondary">{adminStrings.volumeDraftBadge}</Badge>
					{/if}
					<Badge variant={contentStatusVariant(volume.status)}>
						{contentStatusLabel(volume.status)}
					</Badge>
					<Badge variant="outline" class="gap-1">
						<Disc3 class="h-3 w-3" />
						{volume.chapterCount}
						{contentPlural(volume.chapterCount, adminStrings.contentChapterForms)}
					</Badge>
					<Badge variant="outline" class="gap-1">
						<Archive class="h-3 w-3" />
						{volume.archiveCount}{adminStrings.contentInArchiveSuffix}
					</Badge>
					<Badge variant="outline" class="gap-1">
						<ImageIcon class="h-3 w-3" />
						{volume.illustrationCount}
						{contentPlural(volume.illustrationCount, adminStrings.contentIllustrationForms)}
					</Badge>
				</div>
			</div>
		</div>
		<div class="flex shrink-0 flex-wrap gap-2">
			{#if book}
				<Button
					href={resolve('/books/[bookId]/[volumeId]', { bookId: book.id, volumeId: volume.id })}
					target="_blank"
					variant="outline"
					size="sm"
					class="gap-1.5"
				>
					<ExternalLink class="h-3.5 w-3.5" />
					{adminStrings.contentOnSiteBtn}
				</Button>
			{/if}
			<Button variant="outline" size="sm" class="gap-1.5" onclick={onEdit}>
				<Pencil class="h-3.5 w-3.5" />
				{adminStrings.contentEditVolumeBtn}
			</Button>
		</div>
	</CardContent>
</Card>
