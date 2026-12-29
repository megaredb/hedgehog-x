<script lang="ts">
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';
	import BroadcastBookmarkRow from '$lib/features/broadcasts/ui/program-parts/BroadcastBookmarkRow.svelte';
	import type {
		BroadcastBookmark,
		BroadcastBookmarkClip
	} from '$lib/features/broadcasts/ui/program-parts/bookmark-panel-types';

	interface Props {
		bookmarks: BroadcastBookmark[];
		showOnTimeline?: boolean;
		sharedClipFor: (bookmark: BroadcastBookmark) => BroadcastBookmarkClip | null;
		onSeek: (bookmark: BroadcastBookmark) => void;
		onShare: (bookmark: BroadcastBookmark) => void;
		onTogglePublic: (bookmark: BroadcastBookmark) => void;
		onEdit: (bookmark: BroadcastBookmark) => void;
		onRemove: (bookmark: BroadcastBookmark) => void;
		status?: string | null;
		className?: string;
		hideHeading?: boolean;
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
		className = '',
		hideHeading = false
	}: Props = $props();
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 {className}">
	<div class="flex items-center justify-between gap-2">
		<h2 class={hideHeading ? 'sr-only' : 'text-sm font-bold'}>{strings.broadcasts.tabBookmarks}</h2>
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
			<BroadcastBookmarkRow
				{bookmark}
				clip={sharedClipFor(bookmark)}
				{onSeek}
				{onShare}
				{onTogglePublic}
				{onEdit}
				{onRemove}
			/>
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
