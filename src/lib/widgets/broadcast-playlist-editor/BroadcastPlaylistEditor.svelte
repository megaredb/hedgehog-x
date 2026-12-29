<script lang="ts">
	import { ChevronRight, ListMusic, Plus } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Card } from '$lib/shared/ui/card';
	import { formatBroadcastDuration as formatDuration, pluralRu } from '$lib/shared/lib/utils';
	import {
		MAX_BROADCAST_ITEMS,
		resolveBroadcastPlaylist,
		type BroadcastPlaylistRow
	} from '$lib/entities/broadcast';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import BroadcastChapterPickerDialog from '$lib/features/broadcasts/ui/BroadcastChapterPickerDialog.svelte';
	import BroadcastPlaylistEditorRow from '$lib/features/broadcasts/ui/list-parts/BroadcastPlaylistEditorRow.svelte';
	import {
		buildChapterVersionIndex,
		buildVolumeInfoIndex
	} from '$lib/features/broadcasts/ui/list-parts/picker-library';
	import {
		changePlaylistItemVersion,
		mergePlaylistSelection,
		movePlaylistItem,
		playlistRowLabel,
		removePlaylistItem
	} from '$lib/features/broadcasts/ui/list-parts/playlist-editing';

	interface Props {
		library: PickerBook[];
		items: BroadcastPlaylistRow[];
		onChange: (items: BroadcastPlaylistRow[]) => void;
		showHeading?: boolean;
		/** When provided, the picker is hosted by the caller (e.g. AdaptiveNavigator or modal). */
		onOpenChapterPicker?: () => void;
		lockedChapterIds?: string[];
	}

	let {
		library,
		items,
		onChange,
		showHeading = true,
		onOpenChapterPicker,
		lockedChapterIds = []
	}: Props = $props();
	const lockedChapterSet = $derived(new Set(lockedChapterIds));

	let dragIndex = $state<number | null>(null);
	let dragOverIndex = $state<number | null>(null);
	let announcement = $state('');
	let dialogOpen = $state(false);

	function openPicker() {
		if (onOpenChapterPicker) onOpenChapterPicker();
		else dialogOpen = true;
	}
	let keySeq = 0;

	const resolved = $derived(resolveBroadcastPlaylist(library, items));
	const totalDuration = $derived(resolved.reduce((sum, row) => sum + row.durationSeconds, 0));
	const remainingSlots = $derived(Math.max(0, MAX_BROADCAST_ITEMS - items.length));
	const limitReached = $derived(remainingSlots === 0);
	const versionsByChapter = $derived(buildChapterVersionIndex(library));
	const volumeInfoByChapterId = $derived(buildVolumeInfoIndex(library));

	function versionsFor(chapterId: string) {
		return versionsByChapter.get(chapterId) ?? [];
	}

	function applyChapters(chapterIds: string[]) {
		const merged = mergePlaylistSelection(items, chapterIds, MAX_BROADCAST_ITEMS, () =>
			String(++keySeq)
		);
		if (!merged.changed) return;
		onChange(merged.items);
		announcement = strings.broadcasts.programSelectionApplied(
			`${merged.items.length} ${pluralRu(merged.items.length, ...strings.broadcasts.programChapterForms)}`
		);
	}

	function changeVersion(index: number, versionId: string) {
		if (lockedChapterSet.has(items[index]?.chapterId ?? '')) return;
		const next = changePlaylistItemVersion(items, index, versionId);
		if (next) onChange(next);
	}

	function move(index: number, delta: number) {
		if (lockedChapterSet.has(items[index]?.chapterId ?? '')) return;
		const next = movePlaylistItem(items, index, index + delta);
		if (!next) return;
		onChange(next);
		announcement = strings.broadcasts.programMoved(index + delta + 1);
	}

	function removeAt(index: number) {
		if (lockedChapterSet.has(items[index]?.chapterId ?? '')) return;
		const removed = resolved[index];
		if (removed) {
			announcement = strings.broadcasts.programRemoved(
				playlistRowLabel(removed, strings.broadcasts.programUnknownChapter)
			);
		}
		if (dragIndex !== null) {
			dragIndex = null;
			dragOverIndex = null;
		}
		onChange(removePlaylistItem(items, index));
	}

	function startDrag(event: DragEvent, index: number) {
		if (lockedChapterSet.has(items[index]?.chapterId ?? '')) return;
		dragIndex = index;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', items[index]?.key ?? String(index));
		}
	}

	function overDrag(event: DragEvent, index: number) {
		if (dragIndex === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		dragOverIndex = index;
	}

	function dropDrag(event: DragEvent, index: number) {
		event.preventDefault();
		const from = dragIndex;
		dragIndex = null;
		dragOverIndex = null;
		if (from === null || from === index) return;
		move(from, index - from);
	}

	function endDrag() {
		dragIndex = null;
		dragOverIndex = null;
	}
</script>

<div class="flex items-center justify-between gap-2">
	<Button type="button" size="sm" variant="outline" class="gap-1.5" onclick={openPicker}>
		<Plus class="h-3.5 w-3.5" />
		{strings.broadcasts.programDialogTitle}
	</Button>
	{#if totalDuration > 0}
		<span class="hidden text-xs text-muted-foreground max-[620px]:block"
			>{items.length}
			{pluralRu(items.length, ...strings.broadcasts.programChapterForms)} · {formatDuration(
				totalDuration
			)}</span
		>
	{/if}
</div>
<Card class="gap-0 rounded-xl border-0 p-3 shadow-none">
	<div class="flex flex-wrap items-center gap-2 {showHeading ? 'justify-between' : 'justify-end'}">
		{#if showHeading}
			<div class="flex flex-wrap items-center gap-2">
				<p class="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
					<ListMusic class="h-3.5 w-3.5" />
					{strings.broadcasts.formChapterGroupLabel}
				</p>
				{#if items.length > 0}
					<span
						class="rounded-full border border-border/60 bg-background/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
					>
						{items.length}
						{pluralRu(items.length, ...strings.broadcasts.programChapterForms)}
					</span>
				{/if}
			</div>
		{/if}
	</div>
	{#if showHeading}
		<p class="mt-1 text-[11px] text-muted-foreground">
			{strings.broadcasts.programDescription}
		</p>
	{/if}
	{#if limitReached}
		<p
			class="mt-2 rounded-lg border border-dashed border-border/60 p-2.5 text-[11px] text-muted-foreground"
		>
			{strings.broadcasts.programAddLimit(MAX_BROADCAST_ITEMS)}
		</p>
	{/if}

	{#if resolved.length === 0}
		<button
			type="button"
			onclick={openPicker}
			class="mt-3 flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3 text-left transition hover:border-primary/40 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		>
			<span
				class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground"
				><ListMusic class="h-5 w-5" /></span
			>
			<span class="min-w-0 flex-1 text-xs font-medium text-muted-foreground"
				>{strings.broadcasts.programEmpty}</span
			>
			<ChevronRight class="size-4 shrink-0 text-muted-foreground" />
		</button>
	{:else}
		<ol class="mt-3 space-y-1.5" aria-label={strings.broadcasts.programListAria}>
			{#each resolved as row, index (row.key)}
				<BroadcastPlaylistEditorRow
					{row}
					{index}
					total={resolved.length}
					versions={versionsFor(row.chapterId)}
					volumeInfo={volumeInfoByChapterId.get(row.chapterId)}
					dragging={dragIndex === index}
					dragOver={dragOverIndex === index && dragIndex !== null && dragIndex !== index}
					locked={lockedChapterSet.has(row.chapterId)}
					onMove={move}
					onRemove={removeAt}
					onVersionChange={changeVersion}
					onDragStart={startDrag}
					onDragOver={overDrag}
					onDrop={dropDrag}
					onDragEnd={endDrag}
				/>
			{/each}
		</ol>
		<p class="mt-2 text-[11px] text-muted-foreground max-[620px]:hidden">
			{strings.broadcasts.programDragHint}
		</p>
		{#if totalDuration > 0}
			<div
				class="mt-1 hidden items-center justify-between text-[11px] text-muted-foreground max-[620px]:flex"
			>
				<span
					>{items.length} {pluralRu(items.length, ...strings.broadcasts.programChapterForms)}</span
				>
				<span>{formatDuration(totalDuration)}</span>
			</div>
		{/if}
	{/if}
	<div class="sr-only" aria-live="polite">{announcement}</div>

	{#if !onOpenChapterPicker}
		<BroadcastChapterPickerDialog
			bind:open={dialogOpen}
			{library}
			remaining={remainingSlots}
			mode="edit"
			initialSelectedIds={items.map((item) => item.chapterId)}
			onAdd={applyChapters}
		/>
	{/if}
</Card>
