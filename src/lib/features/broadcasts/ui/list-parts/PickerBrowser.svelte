<script lang="ts">
	import { BookOpen, Layers, ListMusic } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		formatPickerVolumeLabel as volumeLabel,
		type PickerBook,
		type PickerChapter,
		type PickerVolume
	} from '../chapter-picker-search';
	import { formatPickerChapterTitle, formatPickerDuration } from './picker-format';

	interface Props {
		books: PickerBook[];
		activeBook: PickerBook | null;
		activeVolume: PickerVolume | null;
		selectedBookId: string | null;
		selectedVolumeId: string | null;
		selectedChapterId: string | null;
		onSelectBook: (book: PickerBook) => void;
		onSelectVolume: (volume: PickerVolume) => void;
		onSelectChapter: (chapter: PickerChapter) => void;
	}

	let {
		books,
		activeBook,
		activeVolume,
		selectedBookId,
		selectedVolumeId,
		selectedChapterId,
		onSelectBook,
		onSelectVolume,
		onSelectChapter
	}: Props = $props();
</script>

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
					onclick={() => onSelectBook(book)}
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
						class="w-full rounded-lg border p-2 text-left transition {selectedVolumeId === volume.id
							? 'border-primary bg-primary/10'
							: 'border-transparent hover:border-border hover:bg-muted/50'}"
						aria-pressed={selectedVolumeId === volume.id}
						onclick={() => onSelectVolume(volume)}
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
						onclick={() => onSelectChapter(chapter)}
					>
						<span class="block truncate text-xs font-medium">
							{formatPickerChapterTitle(chapter, { hiddenSuffix: true })}
						</span>
						<span class="block text-[10px] text-muted-foreground">
							{formatPickerDuration(chapter.durationSeconds)}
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
