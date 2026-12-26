<script lang="ts">
	import { untrack } from 'svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import { MAX_BROADCAST_ITEMS } from '$lib/entities/broadcast';
	import type { PickerBook, PickerVolume } from '$lib/features/broadcasts/ui/chapter-picker-search';
	import {
		editableVolumeChapters,
		filterPickerLibrary,
		toggleChapterSelection,
		toggleVolumeSelection
	} from '$lib/features/broadcasts/ui/chapter-multiselect';
	import PickerSearchField from './list-parts/PickerSearchField.svelte';
	import ChapterPickerDialogVolume from './list-parts/ChapterPickerDialogVolume.svelte';
	import { formatPickerChapterAccCount } from './list-parts/picker-format';

	interface Props {
		library: PickerBook[];
		remaining: number;
		initialSelectedIds?: string[];
		mode?: 'add' | 'edit';
		disabledChapterIds?: string[];
		chapterProgressById?: Record<string, number>;
		currentChapterId?: string | null;
		onAdd: (chapterIds: string[]) => void;
		onClose: () => void;
		onSelectionChange?: (count: number) => void;
	}

	let {
		library,
		remaining,
		initialSelectedIds = [],
		mode = 'add',
		disabledChapterIds = [],
		chapterProgressById = {},
		currentChapterId = null,
		onAdd,
		onSelectionChange
	}: Props = $props();

	let query = $state('');
	let selectedIds = $state<string[]>(
		untrack(() => [...new Set(initialSelectedIds)].slice(0, MAX_BROADCAST_ITEMS))
	);
	let limitNotice = $state('');
	let rangeAnchor = $state<string | null>(null);

	const filtered = $derived(filterPickerLibrary(library, query));
	const disabledSet = $derived(new Set(disabledChapterIds));
	const selectedSet = $derived(new Set(selectedIds));
	const selectedCount = $derived(selectedIds.length);
	const editableSelectedCount = $derived(selectedIds.filter((id) => !disabledSet.has(id)).length);
	const capacity = $derived(
		mode === 'edit' ? MAX_BROADCAST_ITEMS : Math.max(0, Math.min(remaining, MAX_BROADCAST_ITEMS))
	);
	const availableSlots = $derived(Math.max(0, capacity - selectedCount));
	const hasActiveQueryOrSelection = $derived(query.trim().length > 0 || editableSelectedCount > 0);
	const visibleChapterIds = $derived(
		filtered.flatMap((bookGroup) =>
			bookGroup.volumes.flatMap((volumeGroup) => volumeGroup.chapters.map((chapter) => chapter.id))
		)
	);

	function rejectLimit() {
		limitNotice = strings.broadcasts.programDialogLimit(
			MAX_BROADCAST_ITEMS,
			formatPickerChapterAccCount(availableSlots)
		);
	}

	function toggleChapterItem(chapterId: string, checked: boolean, shiftKey = false): boolean {
		if (disabledSet.has(chapterId)) return false;
		if (shiftKey && rangeAnchor && visibleChapterIds.includes(rangeAnchor)) {
			const anchorIndex = visibleChapterIds.indexOf(rangeAnchor);
			const targetIndex = visibleChapterIds.indexOf(chapterId);
			const [from, to] =
				anchorIndex < targetIndex ? [anchorIndex, targetIndex] : [targetIndex, anchorIndex];
			let next = selectedIds;
			let limited = false;
			for (let index = from; index <= to; index += 1) {
				const id = visibleChapterIds[index];
				if (disabledSet.has(id)) continue;
				if (checked) {
					const result = toggleChapterSelection(next, id, true, capacity);
					if (result.limited) {
						limited = true;
						break;
					}
					next = result.selectedIds;
				} else {
					next = next.filter((selectedId) => selectedId !== id);
				}
			}
			selectedIds = next;
			if (limited) rejectLimit();
			else limitNotice = '';
			return true;
		}
		const result = toggleChapterSelection(selectedIds, chapterId, checked, capacity);
		if (result.limited) {
			rejectLimit();
			return false;
		}
		selectedIds = result.selectedIds;
		limitNotice = '';
		rangeAnchor = chapterId;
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

	const confirmLabel = $derived(
		selectedCount === 0
			? strings.broadcasts.pickAction
			: `${strings.broadcasts.pickAction} ${formatPickerChapterAccCount(selectedCount)}`
	);

	$effect(() => onSelectionChange?.(selectedCount));

	export function confirm() {
		if (selectedCount === 0) return;
		const ids = selectedIds.slice(0, capacity);
		if (ids.length === 0) return;
		onAdd(ids);
	}
</script>

<div class="flex h-[62dvh] min-h-0 min-w-0 flex-col gap-3">
	<p class="text-[11px] text-muted-foreground max-[620px]:hidden">
		{strings.broadcasts.programDialogVersionHint}
	</p>
	<div class="flex shrink-0 items-center gap-2">
		<div class="flex min-w-0 flex-1 items-center gap-2">
			<PickerSearchField
				bind:value={query}
				placeholder={strings.broadcasts.programDialogSearchPlaceholder}
				ariaLabel={strings.broadcasts.programDialogSearchAria}
				class="min-w-0 flex-1 sm:max-w-[20rem]"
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
		<Button
			type="button"
			size="sm"
			class="ml-auto shrink-0 max-[620px]:hidden"
			disabled={selectedCount === 0}
			onclick={confirm}
		>
			{confirmLabel}
		</Button>
	</div>
	{#if limitNotice}
		<p class="text-[11px] text-destructive" role="alert">{limitNotice}</p>
	{/if}
	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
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
</div>
