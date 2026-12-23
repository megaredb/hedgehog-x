<script lang="ts">
	import { untrack } from 'svelte';
	import { BookOpen, Layers, ListMusic, Search, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		PICKER_SEARCH_LIMIT,
		searchPickerChapters,
		type PickerBook,
		type PickerChapter,
		type PickerChapterMatch,
		type PickerVolume
	} from '$lib/features/broadcasts/ui/chapter-picker-search';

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

	function volumeLabel(volume: PickerVolume): string {
		return (
			volume.displayLabel?.trim() ||
			(volume.volumeNumber != null
				? strings.broadcasts.volumeNumberLabel(volume.volumeNumber)
				: strings.broadcasts.noNumberLabel)
		);
	}

	function findBook(chapterId: string | null): PickerBook | null {
		if (!chapterId) return null;
		return (
			books.find((book) =>
				book.volumes.some((volume) => volume.chapters.some((chapter) => chapter.id === chapterId))
			) ?? null
		);
	}

	function findVolume(chapterId: string | null): PickerVolume | null {
		if (!chapterId) return null;
		for (const book of books) {
			const volume = book.volumes.find((item) =>
				item.chapters.some((chapter) => chapter.id === chapterId)
			);
			if (volume) return volume;
		}
		return null;
	}

	const initialBook = untrack(() => findBook(selected));
	const initialVolume = untrack(() => findVolume(selected));
	let selectedBookId = $state<string | null>(initialBook?.id ?? null);
	let selectedVolumeId = $state<string | null>(initialVolume?.id ?? null);
	let selectedChapterId = $state<string | null>(untrack(() => selected));
	let selectedVersionId = $state<string>(untrack(() => selectedVersion) ?? 'default');
	let searchQuery = $state('');
	let chapterInput = $state<HTMLInputElement | null>(null);
	let searchInput = $state<HTMLInputElement | null>(null);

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

	function formatDuration(seconds: number): string {
		const safe = Math.max(0, Math.floor(seconds));
		const minutes = Math.floor(safe / 60);
		return minutes > 0
			? strings.broadcasts.durationMinShort(minutes)
			: strings.broadcasts.durationSecShort(safe);
	}
</script>

<div class="rounded-xl border border-border/70 bg-muted/10 p-3">
	<div class="relative">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
		/>
		<input
			bind:this={searchInput}
			bind:value={searchQuery}
			oninput={(event) => event.stopPropagation()}
			onkeydown={handleSearchKeydown}
			type="text"
			placeholder={strings.broadcasts.pickerSearchPlaceholder}
			aria-label={strings.broadcasts.pickerSearchAria}
			autocomplete="off"
			spellcheck="false"
			class="h-9 w-full rounded-lg border border-input bg-background pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
		/>
		{#if searchQuery}
			<button
				type="button"
				class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
				aria-label={strings.broadcasts.pickerSearchClearAria}
				onclick={() => {
					searchQuery = '';
					searchInput?.focus();
				}}
			>
				<X class="h-3.5 w-3.5" />
			</button>
		{/if}
	</div>

	{#if hasSearch}
		<div class="mt-3">
			{#if searchResult.total === 0}
				<div
					class="rounded-lg border border-dashed border-border/60 p-4 text-center text-xs text-muted-foreground"
				>
					{strings.broadcasts.pickerSearchEmpty}
				</div>
			{:else}
				<p class="mb-1.5 text-[11px] text-muted-foreground">
					{searchResult.total > searchResult.matches.length
						? strings.broadcasts.pickerSearchLimited(
								searchResult.matches.length,
								searchResult.total
							)
						: strings.broadcasts.pickerSearchFound(searchResult.total)}
				</p>
				<div class="max-h-64 space-y-1 overflow-y-auto overscroll-contain pr-1">
					{#each searchResult.matches as match (match.chapter.id)}
						{@const isSelected = selectedChapterId === match.chapter.id}
						<button
							type="button"
							class="flex w-full items-start justify-between gap-2 rounded-lg border p-2 text-left transition {isSelected
								? 'border-primary bg-primary/10'
								: 'border-transparent hover:border-border hover:bg-muted/50'}"
							aria-pressed={isSelected}
							onclick={() => selectSearchMatch(match)}
						>
							<span class="min-w-0">
								<span class="block truncate text-xs font-medium">
									{match.chapter.chapterNumber}. {match.chapter.title}{match.chapter.published ===
									false
										? strings.broadcasts.chapterHiddenSuffix
										: ''}
								</span>
								<span class="mt-0.5 block truncate text-[10px] text-muted-foreground">
									{match.book.title} · {volumeLabel(match.volume)} · {match.volume.title}
								</span>
							</span>
							<span class="shrink-0 text-[10px] text-muted-foreground">
								{formatDuration(match.chapter.durationSeconds)}
							</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{:else}
		<div class="mt-3 grid gap-3 sm:grid-cols-3">
			<div class="min-w-0">
				<p class="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
					<BookOpen class="h-3.5 w-3.5" />
					{strings.broadcasts.bookLabel}
				</p>
				<div class="max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1">
					{#each books as book (book.id)}
						<button
							type="button"
							class="flex w-full items-center gap-2 rounded-lg border p-1.5 text-left transition {selectedBookId ===
							book.id
								? 'border-primary bg-primary/10'
								: 'border-transparent hover:border-border hover:bg-muted/50'}"
							aria-pressed={selectedBookId === book.id}
							onclick={() => selectBook(book)}
						>
							<span class="h-9 w-7 shrink-0 overflow-hidden rounded bg-muted">
								{#if book.coverUrl}
									<img src={book.coverUrl} alt="" class="h-full w-full object-cover" />
								{/if}
							</span>
							<span class="min-w-0">
								<span class="block truncate text-xs font-medium">{book.title}</span>
								<span class="block text-[10px] text-muted-foreground">
									{strings.broadcasts.volumesCount(book.volumes.length)}
								</span>
							</span>
						</button>
					{:else}
						<p class="p-2 text-xs text-muted-foreground">{strings.broadcasts.noBooks}</p>
					{/each}
				</div>
			</div>

			<div class="min-w-0">
				<p class="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
					<Layers class="h-3.5 w-3.5" />
					{strings.broadcasts.volumeLabel}
				</p>
				<div class="max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1">
					{#if activeBook}
						{#each activeBook.volumes as volume (volume.id)}
							<button
								type="button"
								class="w-full rounded-lg border p-2 text-left transition {selectedVolumeId ===
								volume.id
									? 'border-primary bg-primary/10'
									: 'border-transparent hover:border-border hover:bg-muted/50'}"
								aria-pressed={selectedVolumeId === volume.id}
								onclick={() => selectVolume(volume)}
							>
								<span class="block truncate text-xs font-medium">
									{volumeLabel(volume)}
								</span>
								<span class="block truncate text-[10px] text-muted-foreground">
									{volume.title} · {strings.broadcasts.chaptersCount(volume.chapters.length)}
								</span>
							</button>
						{:else}
							<p class="p-2 text-xs text-muted-foreground">
								{strings.broadcasts.noVolumesInBook}
							</p>
						{/each}
					{:else}
						<p class="p-2 text-xs text-muted-foreground">
							{strings.broadcasts.selectBookFirst}
						</p>
					{/if}
				</div>
			</div>

			<div class="min-w-0">
				<p class="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
					<ListMusic class="h-3.5 w-3.5" />
					{strings.broadcasts.chapterLabel}
				</p>
				<div class="max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1">
					{#if activeVolume}
						{#each activeVolume.chapters as chapter (chapter.id)}
							<button
								type="button"
								class="w-full rounded-lg border p-2 text-left transition {selectedChapterId ===
								chapter.id
									? 'border-primary bg-primary/10'
									: 'border-transparent hover:border-border hover:bg-muted/50'}"
								aria-pressed={selectedChapterId === chapter.id}
								onclick={() => selectChapter(chapter)}
							>
								<span class="block truncate text-xs font-medium">
									{chapter.chapterNumber}. {chapter.title}{chapter.published === false
										? strings.broadcasts.chapterHiddenSuffix
										: ''}
								</span>
								<span class="block text-[10px] text-muted-foreground">
									{formatDuration(chapter.durationSeconds)}
								</span>
							</button>
						{:else}
							<p class="p-2 text-xs text-muted-foreground">
								{strings.broadcasts.noPublishedChapters}
							</p>
						{/each}
					{:else}
						<p class="p-2 text-xs text-muted-foreground">
							{strings.broadcasts.selectVolumeFirst}
						</p>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	{#if selectedChapter && availableVersions.length > 0}
		<div class="mt-3 border-t border-border/50 pt-2">
			<p class="text-[11px] font-semibold text-muted-foreground">
				{strings.broadcasts.voiceVersionHeading}
			</p>
			<div class="mt-1.5 flex flex-wrap gap-1.5">
				<button
					type="button"
					class="rounded-lg border px-2 py-1 text-[11px] transition {selectedVersionId === 'default'
						? 'border-primary bg-primary/10 text-foreground'
						: 'border-border text-muted-foreground hover:border-primary/50'}"
					aria-pressed={selectedVersionId === 'default'}
					onclick={() => selectVersion('default')}
				>
					{strings.broadcasts.originalVersion} · {formatDuration(selectedChapter.durationSeconds)}
				</button>
				{#each availableVersions as version (version.versionId)}
					<button
						type="button"
						class="rounded-lg border px-2 py-1 text-[11px] transition {selectedVersionId ===
						version.versionId
							? 'border-primary bg-primary/10 text-foreground'
							: 'border-border text-muted-foreground hover:border-primary/50'}"
						aria-pressed={selectedVersionId === version.versionId}
						onclick={() => selectVersion(version.versionId)}
					>
						{version.label}: {version.title} · {formatDuration(version.durationSeconds)}
					</button>
				{/each}
			</div>
		</div>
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
