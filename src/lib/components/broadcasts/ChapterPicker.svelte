<script lang="ts">
	import { untrack } from 'svelte';
	import { BookOpen, Layers, ListMusic } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	export interface PickerVersion {
		versionId: string;
		title: string;
		label: string;
		durationSeconds: number;
	}

	export interface PickerChapter {
		id: string;
		title: string;
		chapterNumber: number;
		durationSeconds: number;
		versions: PickerVersion[];
	}

	export interface PickerVolume {
		id: string;
		title: string;
		volumeNumber: number | null;
		displayLabel: string | null;
		badgeLabel?: string | null;
		chapters: PickerChapter[];
	}

	export interface PickerBook {
		id: string;
		title: string;
		coverUrl: string | null;
		volumes: PickerVolume[];
	}

	interface Props {
		books: PickerBook[];
		selected: string | null;
		selectedVersion: string | null;
	}

	let { books, selected, selectedVersion }: Props = $props();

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

	function selectBook(book: PickerBook) {
		selectedBookId = book.id;
		selectedVolumeId = book.volumes[0]?.id ?? null;
		selectedChapterId = null;
		selectedVersionId = 'default';
	}

	function selectVolume(volume: PickerVolume) {
		selectedVolumeId = volume.id;
		selectedChapterId = null;
		selectedVersionId = 'default';
	}

	function selectChapter(chapter: PickerChapter) {
		selectedChapterId = chapter.id;
		selectedVersionId = 'default';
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
	<div class="grid gap-3 sm:grid-cols-3">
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
						<p class="p-2 text-xs text-muted-foreground">{strings.broadcasts.noVolumesInBook}</p>
					{/each}
				{:else}
					<p class="p-2 text-xs text-muted-foreground">{strings.broadcasts.selectBookFirst}</p>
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
							onclick={() => selectChapter(chapter)}
						>
							<span class="block truncate text-xs font-medium">
								{chapter.chapterNumber}. {chapter.title}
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
					<p class="p-2 text-xs text-muted-foreground">{strings.broadcasts.selectVolumeFirst}</p>
				{/if}
			</div>
		</div>
	</div>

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
					onclick={() => (selectedVersionId = 'default')}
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
						onclick={() => (selectedVersionId = version.versionId)}
					>
						{version.label}: {version.title} · {formatDuration(version.durationSeconds)}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<input type="hidden" name="chapterId" value={selectedChapterId ?? ''} />
	<input
		type="hidden"
		name="versionId"
		value={availableVersions.length ? selectedVersionId : 'default'}
	/>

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
