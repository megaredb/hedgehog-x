<script lang="ts">
	import { Search } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import type { BookmarkSort } from './bookmarks-view';

	interface Props {
		query?: string;
		sort?: BookmarkSort;
	}

	let { query = $bindable(''), sort = $bindable<BookmarkSort>('new') }: Props = $props();
</script>

<div
	class="flex flex-col gap-2 border-b border-border/50 bg-muted/20 p-3 sm:flex-row sm:items-center"
>
	<div class="relative flex-1">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
		/>
		<input
			bind:value={query}
			placeholder={strings.bookmarks.searchPlaceholder}
			class="h-8 w-full rounded-md border border-input bg-background pr-2.5 pl-8 text-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
		/>
	</div>
	<select
		bind:value={sort}
		aria-label={strings.bookmarks.sortLabel}
		class="h-8 rounded-md border border-input bg-background px-2.5 text-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30 sm:w-48"
	>
		<option value="new">{strings.bookmarks.sortNew}</option>
		<option value="old">{strings.bookmarks.sortOld}</option>
		<option value="chapter">{strings.bookmarks.sortChapter}</option>
	</select>
</div>
