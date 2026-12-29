<script lang="ts">
	import { Bookmark as BookmarkIcon, Eye, EyeOff, Pencil, Trash2 } from '@lucide/svelte';
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import type { BroadcastBookmark, BroadcastBookmarkClip } from './bookmark-panel-types';

	interface Props {
		bookmark: BroadcastBookmark;
		clip: BroadcastBookmarkClip | null;
		onSeek: (bookmark: BroadcastBookmark) => void;
		onShare: (bookmark: BroadcastBookmark) => void;
		onTogglePublic: (bookmark: BroadcastBookmark) => void;
		onEdit: (bookmark: BroadcastBookmark) => void;
		onRemove: (bookmark: BroadcastBookmark) => void;
	}

	let { bookmark, clip, onSeek, onShare, onTogglePublic, onEdit, onRemove }: Props = $props();
</script>

<div class="flex items-start gap-2 rounded-lg border border-border/50 bg-muted/20 p-2">
	<button
		type="button"
		class="flex min-w-0 flex-1 items-center gap-2 text-left"
		onclick={() => onSeek(bookmark)}
		title={strings.broadcasts.jumpToBookmarkTitle}
	>
		<BookmarkIcon class="h-3.5 w-3.5 shrink-0 text-primary" />
		<span
			class="flex shrink-0 flex-col items-end gap-0.5 text-right font-mono text-[10px] text-muted-foreground"
		>
			{#if bookmark.programTimeSeconds != null}
				<span class="whitespace-nowrap text-foreground tabular-nums">
					{formatDuration(bookmark.programTimeSeconds)}
					<span class="font-sans text-[9px]">{strings.bookmarks.bookmarkTimeInAir}</span>
				</span>
			{/if}
			<span class="whitespace-nowrap tabular-nums">
				{formatDuration(bookmark.timestampSeconds)}
				<span class="font-sans text-[9px]">{strings.bookmarks.bookmarkTimeInChapter}</span>
			</span>
		</span>
		<span class="flex min-w-0 flex-1 flex-col">
			<span class="truncate text-xs">{bookmark.note || strings.broadcasts.noNoteFallback}</span>
			{#if bookmark.chapterTitle}
				<span class="truncate text-[9px] text-muted-foreground">
					{strings.bookmarks.chapterBadge}: {bookmark.chapterTitle}
				</span>
			{/if}
		</span>
		{#if clip}
			<span
				class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium {clip.isPublic
					? 'bg-success-500/15 text-success-600 dark:text-success-400'
					: 'bg-muted text-muted-foreground'}"
			>
				{clip.isPublic ? strings.bookmarks.linkActiveBadge : strings.bookmarks.linkHiddenBadge}
			</span>
		{/if}
	</button>
	<div class="flex shrink-0 items-center gap-0.5">
		<button
			type="button"
			class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
			onclick={() => onShare(bookmark)}
			title={strings.broadcasts.shareTitle}
			aria-label={strings.bookmarks.shareBookmarkTitle}
		>
			<ShareIcon class="h-3.5 w-3.5" />
		</button>
		{#if clip}
			<button
				type="button"
				class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
				onclick={() => onTogglePublic(bookmark)}
				title={clip.isPublic
					? strings.broadcasts.hidePublicAccess
					: strings.broadcasts.openPublicAccess}
				aria-label={clip.isPublic
					? strings.broadcasts.hidePublicAccess
					: strings.broadcasts.openPublicAccess}
			>
				{#if clip.isPublic}<EyeOff class="h-3.5 w-3.5" />{:else}<Eye class="h-3.5 w-3.5" />{/if}
			</button>
		{/if}
		<button
			type="button"
			class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
			onclick={() => onEdit(bookmark)}
			title={strings.broadcasts.editTitle}
			aria-label={strings.broadcasts.editBookmarkAria}
		>
			<Pencil class="h-3.5 w-3.5" />
		</button>
		<button
			type="button"
			class="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
			onclick={() => onRemove(bookmark)}
			title={strings.broadcasts.deleteTitle}
			aria-label={strings.bookmarks.deleteBookmark}
		>
			<Trash2 class="h-3.5 w-3.5" />
		</button>
	</div>
</div>
