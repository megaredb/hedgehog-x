<script lang="ts">
	import { ImageOff, Lock, Search, X } from '@lucide/svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { strings } from '$lib/constants/strings';
	import { pluralRu } from '$lib/utils/plural';
	import { MAX_BROADCAST_ITEMS } from '$lib/broadcasts/playlist';
	import type { PickerBook, PickerChapter, PickerVolume } from './chapter-picker-search';
	import {
		countSelectedVolumes,
		filterPickerLibrary,
		selectableVolumeChapters,
		toggleChapterSelection
	} from './chapter-multiselect';
	import SelectionCheckbox from './SelectionCheckbox.svelte';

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

	function formatChapterCount(count: number): string {
		return `${count} ${pluralRu(count, ...strings.broadcasts.programChapterForms)}`;
	}

	function formatChapterAccCount(count: number): string {
		return `${count} ${pluralRu(count, ...strings.broadcasts.programChapterAccForms)}`;
	}

	function formatVolumeCount(count: number): string {
		return `${count} ${pluralRu(count, ...strings.broadcasts.programVolumeForms)}`;
	}

	function formatDuration(seconds: number): string {
		const safe = Math.max(0, Math.floor(seconds));
		if (safe < 60) return strings.broadcasts.durationSecShort(safe);
		const hours = Math.floor(safe / 3600);
		const minutes = Math.floor((safe % 3600) / 60);
		return hours > 0
			? strings.broadcasts.durationHoursMinutes(hours, minutes)
			: strings.broadcasts.durationMinutes(minutes);
	}

	function volumeLabel(volume: PickerVolume): string {
		return (
			volume.displayLabel?.trim() ||
			(volume.volumeNumber != null
				? strings.broadcasts.volumeNumberLabel(volume.volumeNumber)
				: strings.broadcasts.noNumberLabel)
		);
	}

	function chapterLabel(chapter: PickerChapter): string {
		return `${chapter.chapterNumber}. ${chapter.title}`;
	}

	function rejectLimit() {
		limitNotice = strings.broadcasts.programDialogLimit(
			MAX_BROADCAST_ITEMS,
			formatChapterAccCount(availableSlots)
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

	function editableVolumeChapters(volume: PickerVolume): PickerChapter[] {
		return selectableVolumeChapters(volume).filter((chapter) => !disabledSet.has(chapter.id));
	}

	function volumeSelectionState(volume: PickerVolume): 'none' | 'some' | 'all' {
		const chapters = editableVolumeChapters(volume);
		if (chapters.length === 0) return 'none';
		const count = chapters.filter((chapter) => selectedSet.has(chapter.id)).length;
		if (count === 0) return 'none';
		return count === chapters.length ? 'all' : 'some';
	}

	function toggleVolumeGroup(volume: PickerVolume, checked: boolean): boolean {
		const chapterIds = editableVolumeChapters(volume).map((chapter) => chapter.id);
		if (chapterIds.length === 0) return false;
		if (!checked) {
			const removed = new Set(chapterIds);
			selectedIds = selectedIds.filter((id) => !removed.has(id));
			limitNotice = '';
			return true;
		}
		const selected = new Set(selectedIds);
		const additions = chapterIds.filter((id) => !selected.has(id));
		if (selectedIds.length + additions.length > capacity) {
			rejectLimit();
			return false;
		}
		selectedIds = [...selectedIds, ...additions];
		limitNotice = '';
		return true;
	}

	function clearQuery() {
		query = '';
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

<Dialog.Root bind:open>
	<Dialog.Content
		class="flex max-h-[min(86dvh,880px)] w-[min(760px,calc(100vw-28px))] max-w-[calc(100vw-28px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[760px]"
	>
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

		<div class="flex shrink-0 items-center gap-2 border-b border-border/60 px-5 py-3 sm:px-6">
			<div class="relative min-w-0 flex-1">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					bind:value={query}
					type="search"
					placeholder={strings.broadcasts.programDialogSearchPlaceholder}
					aria-label={strings.broadcasts.programDialogSearchAria}
					autocomplete="off"
					spellcheck="false"
					class="h-9 w-full rounded-lg border border-input bg-background pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
				/>
				{#if query}
					<button
						type="button"
						class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
						aria-label={strings.broadcasts.pickerSearchClearAria}
						onclick={clearQuery}
					>
						<X class="h-3.5 w-3.5" />
					</button>
				{/if}
			</div>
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
								{@const volumeState = volumeSelectionState(volumeGroup.volume)}
								{@const editableVolumeCount = editableVolumeChapters(volumeGroup.volume).length}
								{@const volumeChapters = selectableVolumeChapters(volumeGroup.volume)}
								{@const totalChapters = volumeChapters.length}
								{@const volumeDuration = volumeChapters.reduce(
									(sum, chapter) => sum + Math.max(0, chapter.durationSeconds),
									0
								)}
								<div class="overflow-hidden rounded-xl border border-border/60 bg-background/40">
									<div class="flex items-center bg-muted/40 px-3 py-2.5">
										<label class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
											<SelectionCheckbox
												checked={volumeState === 'all'}
												indeterminate={volumeState === 'some'}
												disabled={editableVolumeCount === 0}
												ariaLabel={strings.broadcasts.programDialogSelectVolumeAria(
													volumeGroup.volume.title
												)}
												onchange={(checked) => toggleVolumeGroup(volumeGroup.volume, checked)}
											/>
											<span
												class="relative flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-muted"
											>
												{#if volumeGroup.volume.coverUrl}
													<img
														src={volumeGroup.volume.coverUrl}
														alt=""
														class="h-full w-full object-cover"
														loading="lazy"
													/>
												{:else}
													<ImageOff class="h-4 w-4 text-muted-foreground/60" />
												{/if}
											</span>
											<span class="min-w-0 flex-1">
												<span class="block truncate text-xs font-semibold">
													{volumeGroup.volume.title}
												</span>
												<span class="block text-[10px] text-muted-foreground">
													{volumeLabel(volumeGroup.volume)} · {formatChapterCount(totalChapters)} · {strings.broadcasts.programVolumeTotal(
														formatDuration(volumeDuration)
													)}
												</span>
											</span>
										</label>
									</div>
									<div class="border-t border-border/50">
										{#each volumeGroup.chapters as chapter (chapter.id)}
											{@const locked = disabledSet.has(chapter.id)}
											{@const chapterPercent = Math.round(chapterProgressById[chapter.id] ?? 0)}
											<label
												class="flex items-center gap-2.5 px-3 py-2 pl-8 text-xs transition {locked
													? 'cursor-not-allowed bg-muted/15'
													: 'cursor-pointer hover:bg-muted/30'}"
												aria-disabled={locked ? 'true' : undefined}
											>
												<SelectionCheckbox
													checked={selectedSet.has(chapter.id)}
													disabled={locked}
													ariaLabel={chapterLabel(chapter)}
													onchange={(checked) => toggleChapterItem(chapter.id, checked)}
												/>
												<span class="min-w-0 flex-1 break-words">
													{chapterLabel(chapter)}
												</span>
												{#if locked}
													<span
														class="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground"
													>
														<Lock class="h-3 w-3" />
														{chapter.id === currentChapterId
															? strings.broadcasts.programDialogCurrentChapter
															: chapterPercent > 0
																? strings.broadcasts.programDialogListened(chapterPercent)
																: strings.broadcasts.programDialogAlreadyPlayed}
													</span>
												{:else if selectedSet.has(chapter.id)}
													<span
														class="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary"
														>{strings.broadcasts.programDialogInProgram}</span
													>
												{/if}
												<span class="shrink-0 text-[10px] text-muted-foreground tabular-nums">
													{formatDuration(chapter.durationSeconds)}
												</span>
											</label>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					</section>
				{/each}
			{/if}
		</div>

		<div
			class="flex shrink-0 flex-col items-stretch justify-between gap-3 border-t border-border/60 bg-muted/20 px-5 py-3 sm:flex-row sm:items-center sm:px-6"
		>
			<div class="min-w-0 text-xs text-muted-foreground" aria-live="polite">
				{#if selectedCount > 0}
					{strings.broadcasts.selectedLabel}
					<strong class="font-semibold text-foreground">
						{formatVolumeCount(selectedVolumes)} · {formatChapterCount(selectedCount)}
					</strong>
				{:else}
					{strings.broadcasts.programDialogNothingSelected}
				{/if}
				{#if limitNotice}
					<p class="mt-1 text-[11px] text-destructive" role="alert">{limitNotice}</p>
				{:else if availableSlots > 0 && (mode === 'edit' || remaining < MAX_BROADCAST_ITEMS)}
					<p class="mt-1 text-[11px] text-muted-foreground">
						{strings.broadcasts.programDialogRemaining(formatChapterAccCount(availableSlots))}
					</p>
				{/if}
			</div>
			<div class="flex shrink-0 flex-wrap items-center justify-end gap-2">
				<Button type="button" variant="ghost" size="sm" onclick={() => (open = false)}>
					{strings.common.cancel}
				</Button>
				<Button type="button" size="sm" disabled={selectedCount === 0} onclick={confirm}>
					{selectedCount === 0
						? strings.broadcasts.programDialogAddEmpty
						: mode === 'edit'
							? strings.broadcasts.programDialogApply(formatChapterAccCount(selectedCount))
							: strings.broadcasts.programDialogAdd(formatChapterAccCount(selectedCount))}
				</Button>
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>
