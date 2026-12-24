<script lang="ts">
	import BroadcastBookmarksPanel from '$lib/features/broadcasts/ui/BroadcastBookmarksPanel.svelte';
	import { strings } from '$lib/shared/constants';
	import { BOOKMARKS, sharedClipFor } from './fixtures';

	type BookmarksState = 'default' | 'status' | 'empty';

	let { state }: { state: BookmarksState } = $props();
</script>

<div
	class="flex h-[440px] w-[440px] flex-col rounded-2xl border border-border/50 bg-card/90 text-card-foreground shadow-sm"
	data-bookmarks-state={state}
>
	<BroadcastBookmarksPanel
		bookmarks={state === 'empty' ? [] : BOOKMARKS}
		showOnTimeline={true}
		{sharedClipFor}
		onSeek={() => {}}
		onShare={() => {}}
		onTogglePublic={() => {}}
		onEdit={() => {}}
		onRemove={() => {}}
		status={state === 'status' ? strings.broadcasts.bookmarkLinkCopied : null}
		className="flex!"
	/>
</div>
