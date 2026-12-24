<script lang="ts">
	import { Check, FileAudio, FileText, Pencil, Trash2 } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { mediaThumbUrl } from '$lib/features/client';
	import TgsSticker from '$lib/features/broadcasts/ui/TgsSticker.svelte';
	import { cn, formatBytes } from '$lib/shared/lib/utils';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import {
		canDeleteMediaFile,
		formatMediaDate,
		isGifImageFile,
		isTgsFile,
		mediaUsageCount
	} from './media-library';

	interface Props {
		file: MediaLibraryFile;
		isSelected: boolean;
		multiple: boolean;
		mode: 'pick' | 'manage';
		isFullAdmin: boolean;
		onopen: (file: MediaLibraryFile) => void;
		onedit: (file: MediaLibraryFile, event?: MouseEvent) => void;
		ondelete: (file: MediaLibraryFile, event?: MouseEvent) => void;
	}

	let { file, isSelected, multiple, mode, isFullAdmin, onopen, onedit, ondelete }: Props = $props();

	const usageCount = $derived(mediaUsageCount(file));
	const canDelete = $derived(canDeleteMediaFile(file, mode, isFullAdmin));
</script>

<li class="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
	<button
		type="button"
		class={cn(
			'flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-left transition hover:bg-muted/40',
			isSelected && 'bg-primary/10'
		)}
		onclick={() => onopen(file)}
	>
		<span
			class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/50 bg-muted/40"
		>
			{#if file.type === 'image' && !isGifImageFile(file)}
				<img
					src={mediaThumbUrl(file.url, 320, 'webp') ?? file.url}
					alt={file.alt || ''}
					class="h-full w-full object-cover"
					loading="lazy"
				/>
			{:else if file.type === 'image'}
				<img
					src={file.url}
					alt={file.alt || ''}
					class="h-full w-full object-contain"
					loading="lazy"
				/>
			{:else if file.type === 'video'}
				<video
					src={file.url}
					class="h-full w-full object-cover"
					autoplay
					loop
					muted
					playsinline
					preload="metadata"
					aria-label={file.name}
				></video>
			{:else if isTgsFile(file)}
				<TgsSticker src={file.url} class="h-full w-full" label={file.name} />
			{:else if file.type === 'audio'}
				<FileAudio class="h-5 w-5 text-primary" />
			{:else}
				<FileText class="h-5 w-5 text-primary" />
			{/if}
		</span>
		<span class="min-w-0 flex-1">
			<span class="flex items-center gap-1.5 text-xs font-medium">
				<span class="truncate">{file.name}</span>
				{#if usageCount > 0}
					<Badge variant="secondary" class="h-4 px-1.5 text-[10px]">
						исп. {usageCount}
					</Badge>
				{/if}
			</span>
			<span class="block truncate font-mono text-[10px] text-muted-foreground">{file.key}</span>
			<span class="mt-0.5 block text-[10px] text-muted-foreground">
				{formatBytes(file.size)}
				{#if file.width && file.height}· {file.width}×{file.height}{/if}
				{#if file.lastModified}· {formatMediaDate(file.lastModified)}{/if}
			</span>
		</span>
		{#if multiple && isSelected}
			<Check class="h-4 w-4 shrink-0 text-primary" />
		{/if}
	</button>
	{#if file.id}
		<Button
			type="button"
			variant="ghost"
			size="icon-xs"
			title="Редактировать"
			onclick={(event) => onedit(file, event)}
		>
			<Pencil class="h-3.5 w-3.5" />
		</Button>
		{#if canDelete}
			<Button
				type="button"
				variant="ghost"
				size="icon-xs"
				class="text-destructive hover:text-destructive"
				title="Удалить"
				onclick={(event) => ondelete(file, event)}
			>
				<Trash2 class="h-3.5 w-3.5" />
			</Button>
		{/if}
	{/if}
</li>
