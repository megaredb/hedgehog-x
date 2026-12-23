<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import * as Accordion from '$lib/components/ui/accordion';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import VersionBadge from '$lib/components/bookmarks/VersionBadge.svelte';
	import { strings } from '$lib/constants/strings';
	import { formatBytes } from '$lib/utils/format';
	import type { OfflineBook, OfflineVolume } from '$lib/client/db';

	interface Props {
		variant: 'active' | 'downloaded';
		volumeId: string;
		versionId: string;
		volume?: OfflineVolume;
		book?: OfflineBook;
		itemCount: number;
		totalBytes: number;
		hasMultipleVersions: boolean;
		rows: Snippet;
		footer: Snippet;
	}

	let {
		variant,
		volumeId,
		versionId,
		volume,
		book,
		itemCount,
		totalBytes,
		hasMultipleVersions,
		rows,
		footer
	}: Props = $props();
</script>

<Accordion.Item value={`${volumeId}:${versionId}`}>
	<div class="flex items-center gap-2 px-4 py-3">
		<div class="flex min-w-0 flex-1 items-center gap-4">
			{#if volume?.coverUrl}
				<a
					href={`/books/${volume.bookId}/${volume.id}`}
					aria-label={strings.downloads.goToVolumeAria}
				>
					<BlurhashImage
						src={volume.coverUrl}
						blurhash={volume.blurhash}
						alt={strings.downloads.coverAlt}
						class="aspect-[7/10] w-10 rounded-md shadow-sm"
					/>
				</a>
			{/if}
			<div class="min-w-0 flex-1 text-left">
				<a
					href={volume ? resolve(`/books/${volume.bookId}/${volume.id}`) : '#'}
					class="block w-fit max-w-full truncate text-base font-semibold text-foreground hover:underline"
					onclick={(e) => e.stopPropagation()}
				>
					{volume?.title || strings.downloads.volumeFallback(volumeId)}
				</a>
				{#if book}
					<a
						href={`/books/${book.id}#volumes`}
						onclick={(e) => e.stopPropagation()}
						class="mt-0.5 block w-fit max-w-full truncate text-[11px] text-muted-foreground hover:text-foreground hover:underline"
					>
						{book.title}
					</a>
				{/if}
				<p
					class="mt-0.5 text-xs {variant === 'active'
						? 'text-muted-foreground'
						: 'font-medium text-green-600'}"
				>
					{#if variant === 'active'}
						{strings.downloads.inQueueCount(itemCount)}
						{#if totalBytes > 0}
							· ~{formatBytes(totalBytes)}
						{/if}
					{:else}
						{strings.downloads.availableOffline(itemCount)}
						{#if totalBytes > 0}
							<span class="font-normal text-muted-foreground">
								· {formatBytes(totalBytes)}
							</span>
						{/if}
					{/if}
				</p>
				<VersionBadge {versionId} {hasMultipleVersions} class="mt-1 w-fit text-[11px]" />
			</div>
		</div>
		<Accordion.Trigger
			class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
			title={strings.downloads.showChaptersTitle}
			aria-label={strings.downloads.showChaptersTitle}
		>
			<span class="hidden sm:inline">{strings.downloads.chaptersShort}</span>
		</Accordion.Trigger>
	</div>
	<Accordion.Content class="border-t bg-muted/5 p-3 pt-2">
		<div class="mt-1 flex flex-col gap-2">
			{@render rows()}
		</div>
		<div class="mt-3 flex justify-end border-t border-border/50 pt-3">
			{@render footer()}
		</div>
	</Accordion.Content>
</Accordion.Item>
