<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
	import type { PickerBook, PickerVolume } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import {
		countSelectedVolumes,
		editableVolumeChapters,
		filterPickerLibrary,
		toggleChapterSelection,
		toggleVolumeSelection
	} from '$lib/features/broadcasts/ui/chapter-multiselect';
	import PickerSearchField from './list-parts/PickerSearchField.svelte';
	import ChapterPickerDialogVolume from './list-parts/ChapterPickerDialogVolume.svelte';
	import ChapterPickerDialogFooter from './list-parts/ChapterPickerDialogFooter.svelte';
	import { formatPickerChapterAccCount } from './list-parts/picker-format';

	interface Props {
		open?: boolean;
		library: PickerBook[];
		/** How many chapters the current programme can still accept in append mode. */
		remaining: number;
		/** In edit mode these chapters start checked and the confirm applies the whole selection. */
		initialSelectedIds?: string[];
		mode?: 'add' | 'edit';
		/** Checked, but locked: a chapter already heard or currently on air in a LIVE broadcast. */
		disabledChapterIds?: string[];
		chapterProgressById?: Record<string, number>;
		currentChapterId?: string | null;
		onAdd: (chapterIds: string[]) => void;
	}

	let {
		open = $bindable(false),
		library,
		remaining,
		initialSelectedIds = [],
		mode = 'add',
		disabledChapterIds = [],
		chapterProgressById = {},
		currentChapterId = null,
		onAdd
	}: Props = $props();
	let wasOpen = false;

	let query = $state('');
	let selectedIds = $state<string[]>([]);
	let limitNotice = $state('');

	const filtered = $derived(filterPickerLibrary(library, query));
	const disabledSet = $derived(new Set(disabledChapterIds));
	const selectedSet = $derived(new Set(selectedIds));
	const selectedCount = $derived(selectedIds.length);
	const editableSelectedCount = $derived(selectedIds.filter((id) => !disabledSet.has(id)).length);
	const selectedVolumes = $derived(countSelectedVolumes(library, selectedIds));
	const capacity = $derived(
		mode === 'edit' ? MAX_BROADCAST_ITEMS : Math.max(0, Math.min(remaining, MAX_BROADCAST_ITEMS))
	);
	const availableSlots = $derived(Math.max(0, capacity - selectedCount));
	const hasActiveQueryOrSelection = $derived(query.trim().length > 0 || editableSelectedCount > 0);

	$effect(() => {
		if (open && !wasOpen) {
			query = '';
			limitNotice = '';
			selectedIds = [...new Set(initialSelectedIds)].slice(0, MAX_BROADCAST_ITEMS);
		}
		if (!open) {
			query = '';
			selectedIds = [];
			limitNotice = '';
		}
		wasOpen = open;
	});

	function rejectLimit() {
		limitNotice = strings.broadcasts.programDialogLimit(
			MAX_BROADCAST_ITEMS,
			formatPickerChapterAccCount(availableSlots)
		);
	}

	function toggleChapterItem(chapterId: string, checked: boolean): boolean {
		if (disabledSet.has(chapterId)) return false;
		const result = toggleChapterSelection(selectedIds, chapterId, checked, capacity);
		if (result.limited) {
			rejectLimit();
			return false;
		}
		selectedIds = result.selectedIds;
		limitNotice = '';
		return true;
	}

	function toggleVolumeGroup(volume: PickerVolume, checked: boolean): boolean {
		const chapterIds = editableVolumeChapters(volume, (id) => disabledSet.has(id));
		if (chapterIds.length === 0) return false;
		const result = toggleVolumeSelection(selectedIds, volume, checked, capacity, (id) =>
			disabledSet.has(id)
		);
		if (result.limited) {
			rejectLimit();
			return false;
		}
		selectedIds = result.selectedIds;
		limitNotice = '';
		return true;
	}

	function clearAll() {
		query = '';
		selectedIds = selectedIds.filter((id) => disabledSet.has(id));
		limitNotice = '';
	}

	function confirm() {
		if (selectedCount === 0) return;
		const ids = selectedIds.slice(0, capacity);
		if (ids.length === 0) return;
		onAdd(ids);
		open = false;
	}
</script>

<BaseModal
	bind:open
	contentClass="max-h-[min(86dvh,880px)] sm:max-h-[min(86dvh,880px)] w-[min(760px,calc(100vw-28px))] sm:w-[min(760px,calc(100vw-28px))] max-w-[calc(100vw-28px)] sm:max-w-[760px] gap-0 sm:gap-0 p-0 sm:p-0"
	bodyClass="modal-body flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
>
	{#snippet header()}
		<Dialog.Header
			class="shrink-0 gap-1 border-b border-border/60 px-5 py-4 pr-12 text-left sm:px-6"
		>
			<Dialog.Title class="text-lg font-bold sm:text-xl">
				{strings.broadcasts.programDialogTitle}
			</Dialog.Title>
			<Dialog.Description class="text-xs text-muted-foreground">
				{strings.broadcasts.programDialogDescription}
			</Dialog.Description>
			<p class="text-[11px] text-muted-foreground">
				{strings.broadcasts.programDialogVersionHint}
			</p>
		</Dialog.Header>
	{/snippet}

	<div class="flex shrink-0 items-center gap-2 border-b border-border/60 px-5 py-3 sm:px-6">
		<PickerSearchField
			bind:value={query}
			placeholder={strings.broadcasts.programDialogSearchPlaceholder}
			ariaLabel={strings.broadcasts.programDialogSearchAria}
			type="search"
			class="min-w-0 flex-1"
		/>
		<Button
			type="button"
			variant="outline"
			size="sm"
			disabled={!hasActiveQueryOrSelection}
			title={strings.broadcasts.programDialogClearAria}
			onclick={clearAll}
		>
			{strings.broadcasts.programDialogClear}
		</Button>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2 sm:px-6">
		{#if filtered.length === 0}
			<p class="px-1 py-10 text-center text-xs text-muted-foreground">
				{strings.broadcasts.programDialogNothingFound}
			</p>
		{:else}
			{#each filtered as bookGroup (bookGroup.book.id)}
				<section class="pt-3 last:pb-3">
					<h3 class="mb-2 px-1 text-xs font-bold text-muted-foreground">
						{bookGroup.book.title}
					</h3>
					<div class="space-y-2.5">
						{#each bookGroup.volumes as volumeGroup (volumeGroup.volume.id)}
							<ChapterPickerDialogVolume
								volume={volumeGroup.volume}
								chapters={volumeGroup.chapters}
								{selectedSet}
								{disabledSet}
								{chapterProgressById}
								{currentChapterId}
								onToggleChapter={toggleChapterItem}
								onToggleVolume={toggleVolumeGroup}
							/>
						{/each}
					</div>
				</section>
			{/each}
		{/if}
	</div>

	<ChapterPickerDialogFooter
		{selectedCount}
		{selectedVolumes}
		{limitNotice}
		{availableSlots}
		{mode}
		{remaining}
		onClose={() => (open = false)}
		onConfirm={confirm}
	/>
</BaseModal>
