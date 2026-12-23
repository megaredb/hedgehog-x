<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { Clock, MessageCircle, Radio, Trash2, XCircle } from '@lucide/svelte';
	import { Item } from '$lib/shared/ui/item';
	import { Progress } from '$lib/shared/ui/progress';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { formatBytes } from '$lib/shared/lib/utils';
	import type { DownloadStats } from '$lib/features/downloads/model/downloadManager.svelte';
	import type { OfflineChapter, OfflineDownload } from '$lib/features/offline-db';

	interface Props {
		variant: 'active' | 'downloaded';
		volumeId: string;
		bookId?: string;
		chapter: OfflineChapter;
		download: OfflineDownload;
		stats: DownloadStats;
		replayChapterIds: ReadonlySet<string>;
		replayChatChapterIds: ReadonlySet<string>;
		broadcastChatChapterIds: ReadonlySet<string>;
		onRemove: () => void;
	}

	let {
		variant,
		volumeId,
		bookId,
		chapter,
		download,
		stats,
		replayChapterIds,
		replayChatChapterIds,
		broadcastChatChapterIds,
		onRemove
	}: Props = $props();

	const chapterId = $derived(download.baseChapterId ?? chapter.id);
	const href = $derived(
		`/books/${bookId}/${volumeId}?chapter=${encodeURIComponent(chapterId)}&version=${encodeURIComponent(download.versionId ?? 'default')}`
	);
	const replayKey = $derived(download.baseChapterId ?? download.chapterId);
	const isReplay = $derived(replayChapterIds.has(replayKey));
	const replayHasChat = $derived(
		broadcastChatChapterIds.has(download.chapterId) ||
			broadcastChatChapterIds.has(download.baseChapterId ?? '') ||
			replayChatChapterIds.has(replayKey)
	);
</script>

<Item
	class="flex items-center justify-between rounded-lg border bg-background p-3 transition-colors hover:bg-muted/10"
>
	<div class="min-w-0 flex-1 pr-4">
		<a
			{href}
			class="inline-block w-fit max-w-full truncate text-sm font-medium hover:text-primary hover:underline"
			>{download.title || chapter.title}</a
		>
		{#if isReplay}
			<span
				class="ml-2 inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet-500"
				title={replayHasChat
					? strings.downloads.replayWithChatTitle
					: strings.downloads.replayOfflineTitle}
			>
				<Radio class="h-3 w-3" />
				replay
				{#if replayHasChat}<MessageCircle class="h-3 w-3" />{/if}
			</span>
		{/if}
		{#if variant === 'active'}
			{#if download.status === 'downloading'}
				<div class="mt-1.5 flex items-center gap-3">
					<Progress value={stats.percentage} class="h-1.5 flex-1" />
					<span class="w-12 text-right font-mono text-xs text-primary">
						{stats.percentage}%
					</span>
				</div>
			{:else}
				<p class="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
					<Clock class="h-3.5 w-3.5" />
					{strings.downloads.inQueueStatus}
				</p>
			{/if}
		{:else}
			<p class="mt-1 text-xs text-muted-foreground">
				{strings.downloads.sizeLabel(
					stats.totalBytes > 0 ? formatBytes(stats.totalBytes) : strings.downloads.sizeUnknown
				)}
			</p>
		{/if}
	</div>
	{#if variant === 'active'}
		<Button
			variant="ghost"
			size="icon"
			class="shrink-0 text-muted-foreground hover:text-destructive"
			title={strings.downloads.cancelChapterTitle}
			onclick={onRemove}
		>
			<XCircle class="h-4.5 w-4.5" />
		</Button>
	{:else}
		<Button
			variant="ghost"
			size="icon"
			class="shrink-0 text-muted-foreground hover:text-destructive"
			title={strings.downloads.deleteChapterTitle}
			onclick={onRemove}
		>
			<Trash2 class="h-4.5 w-4.5" />
		</Button>
	{/if}
</Item>
