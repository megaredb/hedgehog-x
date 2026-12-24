<script lang="ts">
	import { BookOpen, Clock, Quote } from '@lucide/svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import VersionBadge from '$lib/features/bookmarks/ui/VersionBadge.svelte';
	import { formatBookmarkDate } from '$lib/features/client';
	import type { OfflineBookmark, OfflineChapter, OfflineVolume } from '$lib/features/offline-db';
	import type { SharedClipRef } from '$lib/features/services';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import BookmarkRowActions from './BookmarkRowActions.svelte';

	interface Props {
		bookmark: OfflineBookmark;
		chapter: OfflineChapter | undefined;
		volume: OfflineVolume | undefined;
		hasMultipleVersions: boolean;
		shared: SharedClipRef | null;
		copied: boolean;
		sharing: boolean;
		onPlay: () => void;
		onShare: () => void;
		onToggleVisibility: () => void;
		onEdit: () => void;
		onDelete: () => void;
	}

	let {
		bookmark,
		chapter,
		volume,
		hasMultipleVersions,
		shared,
		copied,
		sharing,
		onPlay,
		onShare,
		onToggleVisibility,
		onEdit,
		onDelete
	}: Props = $props();
</script>

<li class="p-4 sm:p-5">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex min-w-0 items-start gap-3">
			{#if volume?.coverUrl}
				<BlurhashImage
					src={volume.coverUrl}
					blurhash={volume.blurhash}
					alt={volume.title}
					width={48}
					height={64}
					loading="lazy"
					class="h-16 w-12 shrink-0 rounded-lg shadow-sm"
				/>
			{:else}
				<div
					class="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
				>
					<BookOpen class="h-5 w-5" />
				</div>
			{/if}

			<div class="min-w-0 flex-1 space-y-1">
				<div class="flex flex-wrap items-center gap-2">
					<span
						class="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary"
					>
						<Clock class="h-3 w-3" />
						<span>
							{formatDuration(bookmark.timestampSeconds)}
							{#if bookmark.endTimestampSeconds}
								– {formatDuration(bookmark.endTimestampSeconds)}
							{/if}
						</span>
					</span>
					{#if bookmark.createdAt}
						<span class="text-xs text-muted-foreground/70">
							{formatBookmarkDate(bookmark.createdAt)}
						</span>
					{/if}
					<VersionBadge
						versionId={bookmark.versionId}
						{hasMultipleVersions}
						class="text-xxs items-center"
					/>
					{#if shared}
						<span
							class="text-xxs inline-flex items-center rounded-md border px-2 py-0.5 font-semibold {shared.isPublic
								? 'border-success-500/40 bg-success-500/10 text-success-600 dark:text-success-400'
								: 'border-border bg-muted text-muted-foreground'}"
						>
							{shared.isPublic
								? strings.bookmarks.linkActiveBadge
								: strings.bookmarks.linkHiddenBadge}
						</span>
					{/if}
				</div>

				<h3 class="truncate text-sm font-semibold text-foreground sm:text-base">
					{chapter?.title || strings.bookmarks.chapterBadge}
				</h3>
				<p class="truncate text-xs text-muted-foreground">
					{volume?.title || strings.broadcasts.volumeLabel}
				</p>

				{#if bookmark.note}
					<div
						class="mt-1.5 flex w-fit max-w-full items-start gap-1.5 rounded-lg bg-muted/40 px-2.5 py-1.5 text-xs text-foreground/90"
					>
						<Quote class="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
						<span class="wrap-break-word whitespace-pre-wrap italic">{bookmark.note}</span>
					</div>
				{/if}
			</div>
		</div>

		<BookmarkRowActions
			{shared}
			{copied}
			{sharing}
			canShare={Boolean(chapter)}
			{onPlay}
			{onShare}
			{onToggleVisibility}
			{onEdit}
			{onDelete}
		/>
	</div>
</li>
