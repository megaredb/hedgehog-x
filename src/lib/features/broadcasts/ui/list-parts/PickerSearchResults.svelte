<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import {
		formatPickerVolumeLabel as volumeLabel,
		type PickerChapterMatch,
		type PickerSearchResult
	} from '../chapter-picker-search';
	import { formatPickerChapterTitle, formatPickerDuration } from './picker-format';

	interface Props {
		result: PickerSearchResult;
		selectedChapterId: string | null;
		onSelect: (match: PickerChapterMatch) => void;
	}

	let { result, selectedChapterId, onSelect }: Props = $props();
</script>

<div class="mt-3">
	{#if result.total === 0}
		<div
			class="rounded-lg border border-dashed border-border/60 p-4 text-center text-xs text-muted-foreground"
		>
			{strings.broadcasts.pickerSearchEmpty}
		</div>
	{:else}
		<p class="mb-1.5 text-[11px] text-muted-foreground">
			{result.total > result.matches.length
				? strings.broadcasts.pickerSearchLimited(result.matches.length, result.total)
				: strings.broadcasts.pickerSearchFound(result.total)}
		</p>
		<div class="max-h-64 space-y-1 overflow-y-auto overscroll-contain pr-1">
			{#each result.matches as match (match.chapter.id)}
				{@const isSelected = selectedChapterId === match.chapter.id}
				<button
					type="button"
					class="flex w-full items-start justify-between gap-2 rounded-lg border p-2 text-left transition {isSelected
						? 'border-primary bg-primary/10'
						: 'border-transparent hover:border-border hover:bg-muted/50'}"
					aria-pressed={isSelected}
					onclick={() => onSelect(match)}
				>
					<span class="min-w-0">
						<span class="block truncate text-xs font-medium">
							{formatPickerChapterTitle(match.chapter, { hiddenSuffix: true })}
						</span>
						<span class="mt-0.5 block truncate text-[10px] text-muted-foreground">
							{match.book.title} · {volumeLabel(match.volume)} · {match.volume.title}
						</span>
					</span>
					<span class="shrink-0 text-[10px] text-muted-foreground">
						{formatPickerDuration(match.chapter.durationSeconds)}
					</span>
				</button>
			{/each}
		</div>
	{/if}
</div>
