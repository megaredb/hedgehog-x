<script lang="ts">
	import { Search, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		hasActiveBookmarkFilters,
		type BookmarkBookOption,
		type BookmarkFilters
	} from './bookmark-filters';

	interface Props {
		filters: BookmarkFilters;
		bookOptions: BookmarkBookOption[];
		found: number;
		total: number;
		onReset: () => void;
	}

	let { filters = $bindable(), bookOptions, found, total, onReset }: Props = $props();

	const hasActiveFilters = $derived(hasActiveBookmarkFilters(filters));
	const fieldLabel = 'text-[10px] font-semibold tracking-wider text-muted-foreground uppercase';
	const fieldControl =
		'h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30';
</script>

<div class="mb-6 space-y-2.5 rounded-2xl border border-border/60 bg-card/60 p-4">
	<div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.searchLabel}</span>
			<div class="relative">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					bind:value={filters.query}
					placeholder={strings.bookmarks.searchPlaceholder}
					class="h-9 w-full rounded-md border border-input bg-background pr-2.5 pl-8 text-xs shadow-xs outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
				/>
			</div>
		</label>
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.bookLabel}</span>
			<select bind:value={filters.bookId} class={fieldControl}>
				<option value="all">{strings.bookmarks.allBooks}</option>
				{#each bookOptions as option (option.id)}
					<option value={option.id}>{option.title}</option>
				{/each}
			</select>
		</label>
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.typeLabel}</span>
			<select bind:value={filters.kind} class={fieldControl}>
				<option value="all">{strings.bookmarks.typeAll}</option>
				<option value="chapters">{strings.bookmarks.typeChapters}</option>
				<option value="broadcasts">{strings.bookmarks.typeBroadcasts}</option>
				<option value="clips">{strings.bookmarks.typeClips}</option>
				<option value="notes">{strings.bookmarks.typeNotes}</option>
			</select>
		</label>
		<label class="space-y-1">
			<span class={fieldLabel}>{strings.bookmarks.sortLabel}</span>
			<select bind:value={filters.sort} class={fieldControl}>
				<option value="new">{strings.bookmarks.sortNew}</option>
				<option value="old">{strings.bookmarks.sortOld}</option>
				<option value="chapter">{strings.bookmarks.sortChapter}</option>
			</select>
		</label>
	</div>
	<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
		<span>{strings.bookmarks.foundCount(found, total)}</span>
		{#if hasActiveFilters}
			<button
				type="button"
				class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
				onclick={onReset}
			>
				<X class="h-3.5 w-3.5" />
				{strings.bookmarks.resetFilters}
			</button>
		{/if}
	</div>
</div>
