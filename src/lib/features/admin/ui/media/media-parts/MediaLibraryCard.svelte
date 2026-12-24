<script lang="ts">
	import {
		Check,
		FileAudio,
		FileText,
		Folder,
		Pencil,
		Sparkles,
		Tag,
		Trash2
	} from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { mediaThumbUrl } from '$lib/features/client';
	import TgsSticker from '$lib/features/broadcasts/ui/TgsSticker.svelte';
	import { cn, formatBytes } from '$lib/shared/lib/utils';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { canDeleteMediaFile, isGifImageFile, isTgsFile, mediaUsageCount } from './media-library';

	interface Props {
		file: MediaLibraryFile;
		isSelected: boolean;
		multiple: boolean;
		mode: 'pick' | 'manage';
		isFullAdmin: boolean;
		deleteAllowed: boolean;
		onopen: (file: MediaLibraryFile) => void;
		onedit: (file: MediaLibraryFile, event?: MouseEvent) => void;
		ondelete: (file: MediaLibraryFile, event?: MouseEvent) => void;
	}

	let {
		file,
		isSelected,
		multiple,
		mode,
		isFullAdmin,
		deleteAllowed,
		onopen,
		onedit,
		ondelete
	}: Props = $props();

	const usageCount = $derived(mediaUsageCount(file));
	const ratio = $derived(file.width && file.height ? `${file.width} / ${file.height}` : undefined);
	const canDelete = $derived(canDeleteMediaFile(file, mode, isFullAdmin));
</script>

<div
	class={cn(
		'group relative mb-3 break-inside-avoid overflow-hidden rounded-xl border bg-muted/20 transition',
		isSelected
			? 'border-primary ring-2 ring-primary/40'
			: 'border-border/60 hover:border-primary/50'
	)}
>
	<button type="button" class="block w-full text-left" onclick={() => onopen(file)}>
		{#if file.type === 'image' && !isGifImageFile(file)}
			<div
				class="relative w-full overflow-hidden bg-muted/40"
				style={ratio ? `aspect-ratio: ${ratio};` : 'aspect-ratio: 4 / 3;'}
			>
				<BlurhashImage
					src={mediaThumbUrl(file.url, 480, 'webp') ?? file.url}
					blurhash={file.blurhash}
					alt={file.alt || file.name}
					class="absolute inset-0 h-full w-full"
					loading="lazy"
				/>
			</div>
		{:else if file.type === 'image'}
			<div
				class="relative w-full overflow-hidden bg-muted/40"
				style={ratio ? `aspect-ratio: ${ratio};` : 'aspect-ratio: 4 / 3;'}
			>
				<img
					src={file.url}
					alt={file.alt || file.name}
					class="absolute inset-0 h-full w-full object-contain"
					loading="lazy"
				/>
				<span
					class="absolute bottom-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow backdrop-blur"
					>GIF</span
				>
			</div>
		{:else if file.type === 'video'}
			<div
				class="relative w-full overflow-hidden bg-black/40"
				style={ratio ? `aspect-ratio: ${ratio};` : 'aspect-ratio: 4 / 3;'}
			>
				<video
					src={file.url}
					class="absolute inset-0 h-full w-full object-contain"
					autoplay
					loop
					muted
					playsinline
					preload="metadata"
					aria-label={file.name}
				></video>
				<span
					class="absolute bottom-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow backdrop-blur"
					>{file.folder === 'broadcasts' ? 'GIF / стикер' : 'Видео'}</span
				>
			</div>
		{:else if isTgsFile(file)}
			<div
				class="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-muted/40 p-2"
			>
				<TgsSticker src={file.url} class="h-full w-full" label={file.name} />
				<span
					class="absolute bottom-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow backdrop-blur"
					>TGS-стикер</span
				>
			</div>
		{:else}
			<div class="flex h-28 flex-col items-center justify-center gap-1.5 bg-muted/30 p-3">
				{#if file.type === 'audio'}
					<FileAudio class="h-7 w-7 text-primary" />
				{:else}
					<FileText class="h-7 w-7 text-primary" />
				{/if}
				<span class="line-clamp-2 text-center text-[11px] font-medium">{file.name}</span>
			</div>
		{/if}

		<!-- Caption & badges -->
		<div class="space-y-1 p-2">
			<p class="truncate text-xs font-medium">{file.name}</p>
			<div class="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
				<span class="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5">
					<Folder class="h-2.5 w-2.5" />
					{file.folder ?? 'library'}
				</span>
				<span>{formatBytes(file.size)}</span>
				{#if file.width && file.height}
					<span>{file.width}×{file.height}</span>
				{/if}
			</div>
			{#if file.tags?.length}
				<div class="flex flex-wrap gap-1 pt-0.5">
					{#each file.tags.slice(0, 3) as tag (tag)}
						<Badge variant="secondary" class="h-4 px-1.5 text-[9px]">
							<Tag class="mr-0.5 h-2.5 w-2.5" />
							{tag}
						</Badge>
					{/each}
				</div>
			{/if}
		</div>
	</button>

	<!-- Top corner status / actions -->
	<div class="absolute top-2 right-2 left-2 flex items-start justify-between gap-1">
		{#if usageCount > 0}
			<Badge class="bg-background/85 text-[10px] text-foreground backdrop-blur">
				<Sparkles class="mr-0.5 h-2.5 w-2.5 text-success-500" />
				{usageCount}
			</Badge>
		{:else}
			<Badge variant="outline" class="bg-background/80 text-[10px] backdrop-blur">Свободен</Badge>
		{/if}

		<div class="flex items-center gap-1">
			{#if multiple && isSelected}
				<span
					class="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
				>
					<Check class="h-3.5 w-3.5" />
				</span>
			{/if}
			{#if file.id}
				<button
					type="button"
					class="flex h-6 w-6 items-center justify-center rounded-md bg-background/85 text-foreground opacity-0 shadow backdrop-blur transition group-hover:opacity-100 hover:bg-background"
					title="Редактировать метаданные"
					onclick={(event) => onedit(file, event)}
				>
					<Pencil class="h-3 w-3" />
				</button>
				{#if canDelete}
					<button
						type="button"
						class="hover:text-destructive-foreground flex h-6 w-6 items-center justify-center rounded-md bg-background/85 text-destructive opacity-0 shadow backdrop-blur transition group-hover:opacity-100 hover:bg-destructive"
						title={deleteAllowed ? 'Удалить файл' : 'Удаление из R2 отключено в этой среде'}
						onclick={(event) => ondelete(file, event)}
					>
						<Trash2 class="h-3 w-3" />
					</button>
				{/if}
			{/if}
		</div>
	</div>
</div>
