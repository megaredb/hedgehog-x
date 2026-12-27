<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { ExternalLink, FileAudio, FileText, Pencil } from '@lucide/svelte';
	import TgsSticker from '$lib/features/broadcasts/ui/TgsSticker.svelte';
	import { formatBytes } from '$lib/shared/lib/utils';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import { folderLabel, formatMediaDate, mediaPreviewKind } from './media-library';

	interface Props {
		open?: boolean;
		file: MediaLibraryFile | null;
		onedit: (file: MediaLibraryFile) => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	}

	let { open = $bindable(false), file, onedit, modal = true, portalProps }: Props = $props();
</script>

<BaseModal
	mobileDrawer
	bind:open
	title={file?.name ?? 'Предпросмотр файла'}
	description={file?.key ?? ''}
	widthClass="sm:max-w-3xl"
	{modal}
	{portalProps}
>
	{#if file}
		{@const kind = mediaPreviewKind(file)}
		<div class="space-y-4">
			{#if kind === 'image'}
				<div
					class="flex items-center justify-center rounded-xl border border-border/50 bg-muted/30 p-2"
				>
					<img
						src={file.url}
						alt={file.alt || file.name}
						class="max-h-[65dvh] w-auto max-w-full rounded-lg object-contain"
					/>
				</div>
			{:else if kind === 'audio'}
				<div
					class="flex flex-col items-center gap-3 rounded-xl border border-border/50 bg-muted/30 p-6"
				>
					<FileAudio class="h-10 w-10 text-primary" />
					<p class="max-w-full truncate text-sm font-medium">{file.name}</p>
					<audio controls src={file.url} preload="metadata" class="w-full"></audio>
				</div>
			{:else if kind === 'video'}
				<div class="overflow-hidden rounded-xl border border-border/50 bg-black">
					<!-- svelte-ignore a11y_media_has_caption -->
					<video controls src={file.url} preload="metadata" class="mx-auto max-h-[65dvh] w-full"
					></video>
				</div>
			{:else if kind === 'tgs'}
				<div
					class="flex items-center justify-center rounded-xl border border-border/50 bg-muted/30 p-4"
				>
					<TgsSticker src={file.url} class="h-[55dvh] w-full" label={file.name} />
				</div>
			{:else if kind === 'pdf'}
				<iframe
					src={file.url}
					title={file.name}
					class="h-[60dvh] w-full rounded-xl border border-border/60 bg-background"
				></iframe>
			{:else}
				<div
					class="flex flex-col items-center gap-2 rounded-xl border border-border/50 bg-muted/30 p-8 text-center"
				>
					<FileText class="h-10 w-10 text-muted-foreground" />
					<p class="max-w-full truncate text-sm font-medium">{file.name}</p>
					<p class="text-xs text-muted-foreground">
						{file.mimeType || 'Файл'} · {formatBytes(file.size)}
					</p>
				</div>
			{/if}

			<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
				<div class="flex flex-wrap items-center gap-2">
					<span>{formatBytes(file.size)}</span>
					{#if file.width && file.height}
						<span>· {file.width}×{file.height}</span>
					{/if}
					{#if file.folder}
						<span>· {folderLabel(file.folder)}</span>
					{/if}
					{#if file.lastModified}
						<span>· {formatMediaDate(file.lastModified)}</span>
					{/if}
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
					<Button
						variant="outline"
						size="sm"
						class="gap-1.5"
						href={file.url}
						target="_blank"
						rel="noopener noreferrer"
					>
						<ExternalLink class="h-3.5 w-3.5" />
						Открыть
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						class="gap-1.5"
						onclick={() => {
							open = false;
							onedit(file);
						}}
					>
						<Pencil class="h-3.5 w-3.5" />
						Метаданные
					</Button>
					<Button type="button" size="sm" onclick={() => (open = false)}>Закрыть</Button>
				</div>
			</div>
		</div>
	{/if}
</BaseModal>
