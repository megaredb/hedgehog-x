<script lang="ts">
	import { Archive, ExternalLink, MessageSquare, Pencil, Play } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { TableCell, TableRow } from '$lib/shared/ui/table';
	import ConfirmDeleteForm from '../../ConfirmDeleteForm.svelte';
	import type { AdminArchiveTrack, AdminChapter } from '../types';

	let {
		chapter,
		volumeId,
		bookId,
		tracks,
		onEdit,
		onPlay,
		onDeleted,
		onError
	}: {
		chapter: AdminChapter;
		volumeId: string;
		bookId: string | null;
		tracks: AdminArchiveTrack[];
		onEdit: () => void;
		onPlay: () => void;
		onDeleted: () => void;
		onError: (message: string) => void;
	} = $props();

	function openExternal(url: string | null) {
		if (!url) return;
		window.open(url, '_blank', 'noopener,noreferrer');
	}
</script>

<TableRow>
	<TableCell class="font-mono text-xs">{chapter.chapterNumber}</TableCell>
	<TableCell class="min-w-0">
		<div class="flex max-w-80 min-w-0 flex-col">
			<button
				type="button"
				class="block w-full truncate text-left text-sm font-medium hover:underline"
				onclick={onEdit}
			>
				{chapter.title}
			</button>
			<div class="flex max-w-full min-w-0 items-center gap-1">
				<span
					title={chapter.id}
					class="min-w-0 truncate font-mono text-[10px] text-muted-foreground"
				>
					{chapter.id}
				</span>
				{#if bookId}
					<Button
						href={resolve(`/books/${bookId}/${volumeId}?chapter=${chapter.id}` as '/')}
						target="_blank"
						rel="noreferrer"
						variant="ghost"
						size="icon-xs"
						class="shrink-0 text-muted-foreground"
						title={adminStrings.contentOpenChapterOnSiteTitle}
						aria-label={`${adminStrings.contentOpenChapterOnSiteTitle}: ${chapter.title}`}
					>
						<ExternalLink class="h-3 w-3" />
					</Button>
				{/if}
			</div>
		</div>
	</TableCell>
	<TableCell class="hidden font-mono text-xs sm:table-cell">
		{formatDuration(chapter.durationSeconds)}
	</TableCell>
	<TableCell class="hidden md:table-cell">
		{#if chapter.telegramPostUrl}
			<button
				type="button"
				class="inline-flex text-blue-500 hover:text-blue-600"
				aria-label={adminStrings.contentOpenTgPostAria}
				onclick={() => openExternal(chapter.telegramPostUrl)}
			>
				<MessageSquare class="h-4 w-4" />
			</button>
		{:else}
			<span class="text-xs text-muted-foreground">—</span>
		{/if}
	</TableCell>
	<TableCell class="hidden sm:table-cell">
		{#if tracks.length > 0}
			<Badge variant="secondary" class="gap-1 text-[10px]">
				<Archive class="h-3 w-3" />
				{tracks.length}
			</Badge>
		{:else}
			<span class="text-xs text-muted-foreground">—</span>
		{/if}
	</TableCell>
	<TableCell class="text-right">
		<div class="flex items-center justify-end gap-0.5">
			<Button
				onclick={onPlay}
				size="icon-sm"
				variant="ghost"
				title={adminStrings.contentListenAudioTitle}
				aria-label={adminStrings.contentListenAriaPrefix + chapter.title}
			>
				<Play class="h-3.5 w-3.5" />
			</Button>
			<Button
				size="icon-sm"
				variant="ghost"
				title={adminStrings.contentEditChapterTitle}
				aria-label={adminStrings.contentEditChapterAriaPrefix + chapter.title}
				onclick={onEdit}
			>
				<Pencil class="h-3.5 w-3.5" />
			</Button>
			<ConfirmDeleteForm
				id={chapter.id}
				action="?/chapterDelete"
				title={`${strings.common.delete} «${chapter.title}»?`}
				description={adminStrings.contentDeleteChapterDesc}
				requireConfirmation
				confirmationDescription={adminStrings.contentDeleteChapterModalDesc}
				checkboxName="deleteFiles"
				checkboxLabel={adminStrings.contentDeleteChapterFilesLabel}
				checkboxDescription={adminStrings.contentDeleteChapterFilesDesc}
				{onDeleted}
				{onError}
			/>
		</div>
	</TableCell>
</TableRow>
