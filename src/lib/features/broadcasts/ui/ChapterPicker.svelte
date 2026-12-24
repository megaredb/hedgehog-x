<script lang="ts">
	import { untrack } from 'svelte';
	import { strings } from '$lib/shared/constants';
	import {
		PICKER_SEARCH_LIMIT,
		searchPickerChapters,
		formatPickerVolumeLabel as volumeLabel,
		type PickerBook,
		type PickerChapter,
		type PickerChapterMatch,
		type PickerVolume
	} from '$lib/features/broadcasts/ui/chapter-picker-search';
	import PickerSearchField from './list-parts/PickerSearchField.svelte';
	import PickerSearchResults from './list-parts/PickerSearchResults.svelte';
	import PickerBrowser from './list-parts/PickerBrowser.svelte';
	import PickerVersionChips from './list-parts/PickerVersionChips.svelte';
	import { findPickerChapter } from './list-parts/picker-library';

	interface Props {
		books: PickerBook[];
		selected: string | null;
		selectedVersion: string | null;
		/** Called whenever the chosen chapter or voice version changes (including clearing it). */
		onSelect?: (chapterId: string | null, versionId: string) => void;
		/** Omit the native chapterId/versionId inputs when the parent owns the payload. */
		hideInputs?: boolean;
	}

	let { books, selected, selectedVersion, onSelect, hideInputs = false }: Props = $props();

	const initialLocation = untrack(() => findPickerChapter(books, selected));
	let selectedBookId = $state<string | null>(initialLocation?.book.id ?? null);
	let selectedVolumeId = $state<string | null>(initialLocation?.volume.id ?? null);
	let selectedChapterId = $state<string | null>(untrack(() => selected));
	let selectedVersionId = $state<string>(untrack(() => selectedVersion) ?? 'default');
	let searchQuery = $state('');
	let chapterInput = $state<HTMLInputElement | null>(null);

	const activeBook = $derived(books.find((book) => book.id === selectedBookId) ?? null);
	const activeVolume = $derived(
		activeBook?.volumes.find((volume) => volume.id === selectedVolumeId) ?? null
	);
	const selectedChapter = $derived(
		activeVolume?.chapters.find((chapter) => chapter.id === selectedChapterId) ?? null
	);
	const availableVersions = $derived(selectedChapter?.versions ?? []);
	const selectedVersionMeta = $derived(
		availableVersions.find((version) => version.versionId === selectedVersionId) ?? null
	);
	const hasSearch = $derived(searchQuery.trim().length > 0);
	const searchResult = $derived(searchPickerChapters(books, searchQuery, PICKER_SEARCH_LIMIT));

	/**
	 * Hidden inputs keep the form payload native; dispatching bubbling input/change
	 * events lets the admin dirty-guard notice a picker-only edit as well.
	 */
	function notifySelection() {
		onSelect?.(selectedChapterId, selectedVersionId);
		chapterInput?.dispatchEvent(new Event('input', { bubbles: true }));
		chapterInput?.dispatchEvent(new Event('change', { bubbles: true }));
	}

	function selectBook(book: PickerBook) {
		selectedBookId = book.id;
		selectedVolumeId = book.volumes[0]?.id ?? null;
		selectedChapterId = null;
		selectedVersionId = 'default';
		notifySelection();
	}

	function selectVolume(volume: PickerVolume) {
		selectedVolumeId = volume.id;
		selectedChapterId = null;
		selectedVersionId = 'default';
		notifySelection();
	}

	function selectChapter(chapter: PickerChapter) {
		selectedChapterId = chapter.id;
		selectedVersionId = 'default';
		notifySelection();
	}

	function selectVersion(versionId: string) {
		selectedVersionId = versionId;
		notifySelection();
	}

	function selectSearchMatch(match: PickerChapterMatch) {
		selectedBookId = match.book.id;
		selectedVolumeId = match.volume.id;
		selectedChapterId = match.chapter.id;
		selectedVersionId = 'default';
		searchQuery = '';
		notifySelection();
	}

	function handleSearchKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			return;
		}
		if (event.key === 'Escape' && searchQuery) {
			event.preventDefault();
			event.stopPropagation();
			searchQuery = '';
		}
	}
</script>

<div class="rounded-xl border border-border/70 bg-muted/10 p-3">
	<PickerSearchField
		bind:value={searchQuery}
		placeholder={strings.broadcasts.pickerSearchPlaceholder}
		ariaLabel={strings.broadcasts.pickerSearchAria}
		stopInputPropagation
		onkeydown={handleSearchKeydown}
		focusAfterClear
	/>

	{#if hasSearch}
		<PickerSearchResults result={searchResult} {selectedChapterId} onSelect={selectSearchMatch} />
	{:else}
		<PickerBrowser
			{books}
			{activeBook}
			{activeVolume}
			{selectedBookId}
			{selectedVolumeId}
			{selectedChapterId}
			onSelectBook={selectBook}
			onSelectVolume={selectVolume}
			onSelectChapter={selectChapter}
		/>
	{/if}

	{#if selectedChapter && availableVersions.length > 0}
		<PickerVersionChips chapter={selectedChapter} {selectedVersionId} onSelect={selectVersion} />
	{/if}

	{#if !hideInputs}
		<input
			bind:this={chapterInput}
			type="hidden"
			name="chapterId"
			value={selectedChapterId ?? ''}
		/>
		<input
			type="hidden"
			name="versionId"
			value={availableVersions.length ? selectedVersionId : 'default'}
		/>
	{/if}

	<p class="mt-2 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
		{#if selectedChapter && activeVolume && activeBook}
			{strings.broadcasts.selectedLabel}
			<span class="text-foreground"
				>{activeBook.title} · {volumeLabel(activeVolume)} ·
				{selectedChapter.title}{selectedVersionMeta ? ` · ${selectedVersionMeta.label}` : ''}</span
			>
		{:else}
			{strings.broadcasts.pickerRequiredHint}
		{/if}
	</p>
</div>
