<script lang="ts">
	import { Bookmark as BookmarkIcon, Eye, EyeOff, Pencil, Trash2 } from '@lucide/svelte';
	import ShareIcon from '$lib/features/share/ui/ShareIcon.svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';

	interface Bookmark {
		id: string;
		chapterTitle?: string | null;
		chapterId?: string;
		versionId?: string;
		broadcastItemId?: string | null;
		programTimeSeconds?: number | null;
		timestampSeconds: number;
		note: string | null;
	}

	interface SharedClip {
		isPublic: boolean;
	}

	interface Props {
		bookmarks: Bookmark[];
		showOnTimeline?: boolean;
		sharedClipFor: (bookmark: Bookmark) => SharedClip | null;
		onSeek: (bookmark: Bookmark) => void;
		onShare: (bookmark: Bookmark) => void;
		onTogglePublic: (bookmark: Bookmark) => void;
		onEdit: (bookmark: Bookmark) => void;
		onRemove: (bookmark: Bookmark) => void;
		status?: string | null;
		className?: string;
	}

	let {
		bookmarks,
		showOnTimeline = $bindable(false),
		sharedClipFor,
		onSeek,
		onShare,
		onTogglePublic,
		onEdit,
		onRemove,
		status = null,
		className = ''
	}: Props = $props();
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 {className}">
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-bold">{strings.broadcasts.tabBookmarks}</h2>
		<label class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
			{strings.broadcasts.showOnProgressBar}
			<Switch
				bind:checked={showOnTimeline}
				aria-label={strings.broadcasts.showBookmarksOnTimelineAria}
			/>
		</label>
	</div>
	<p class="mt-1 text-[10px] text-muted-foreground">
		{strings.broadcasts.bookmarksPanelDesc}
	</p>
	<div class="mt-3 space-y-1">
		{#each bookmarks as bookmark (bookmark.id)}
			{@const clip = sharedClipFor(bookmark)}
			<div class="flex items-start gap-2 rounded-lg border border-border/50 bg-muted/20 p-2">
				<button
					type="button"
					class="flex min-w-0 flex-1 items-center gap-2 text-left"
					onclick={() => onSeek(bookmark)}
					title={strings.broadcasts.jumpToBookmarkTitle}
				>
					<BookmarkIcon class="h-3.5 w-3.5 shrink-0 text-primary" />
					<span class="shrink-0 font-mono text-[10px] text-muted-foreground"
						>{formatDuration(bookmark.timestampSeconds)}</span
					>
					<span class="flex min-w-0 flex-1 flex-col">
						<span class="truncate text-xs"
							>{bookmark.note || strings.broadcasts.noNoteFallback}</span
						>
						{#if bookmark.chapterTitle}
							<span class="truncate text-[9px] text-muted-foreground">{bookmark.chapterTitle}</span>
						{/if}
					</span>
					{#if clip}
						<span
							class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium {clip.isPublic
								? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
								: 'bg-muted text-muted-foreground'}"
						>
							{clip.isPublic
								? strings.bookmarks.linkActiveBadge
								: strings.bookmarks.linkHiddenBadge}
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
							{#if clip.isPublic}<EyeOff class="h-3.5 w-3.5" />{:else}<Eye
									class="h-3.5 w-3.5"
								/>{/if}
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
		{:else}
			<p class="py-8 text-center text-xs text-muted-foreground">
				{strings.broadcasts.bookmarksEmptyHint}
			</p>
		{/each}
	</div>
	{#if status}
		<p class="mt-2 text-[10px] text-muted-foreground">{status}</p>
	{/if}
</div>
