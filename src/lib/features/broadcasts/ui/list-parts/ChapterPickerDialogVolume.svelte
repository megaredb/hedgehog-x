<script lang="ts">
	import { ImageOff, Lock } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { formatBroadcastDuration as formatDuration } from '$lib/shared/lib/utils';
	import {
		formatPickerVolumeLabel as volumeLabel,
		type PickerChapter,
		type PickerVolume
	} from '../chapter-picker-search';
	import SelectionCheckbox from '../SelectionCheckbox.svelte';
	import {
		editableVolumeChapters,
		getVolumeSelectionState,
		selectableVolumeChapters
	} from '../chapter-multiselect';
	import { formatPickerChapterCount, formatPickerChapterTitle } from './picker-format';

	interface Props {
		volume: PickerVolume;
		/** Chapters visible under the current query. */
		chapters: PickerChapter[];
		selectedSet: ReadonlySet<string>;
		disabledSet: ReadonlySet<string>;
		chapterProgressById: Record<string, number>;
		currentChapterId: string | null;
		onToggleChapter: (chapterId: string, checked: boolean, shiftKey?: boolean) => boolean;
		onToggleVolume: (volume: PickerVolume, checked: boolean) => boolean;
	}

	let {
		volume,
		chapters,
		selectedSet,
		disabledSet,
		chapterProgressById,
		currentChapterId,
		onToggleChapter,
		onToggleVolume
	}: Props = $props();

	const volumeState = $derived(
		getVolumeSelectionState(volume, selectedSet, (id) => disabledSet.has(id))
	);
	const editableVolumeCount = $derived(
		editableVolumeChapters(volume, (id) => disabledSet.has(id)).length
	);
	const volumeChapters = $derived(selectableVolumeChapters(volume));
	const totalChapters = $derived(volumeChapters.length);
	const volumeDuration = $derived(
		volumeChapters.reduce((sum, chapter) => sum + Math.max(0, chapter.durationSeconds), 0)
	);
</script>

<div class="overflow-hidden rounded-xl border border-border/60 bg-background/40 select-none">
	<div class="flex items-center bg-muted/40 px-3 py-2.5">
		<label class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
			<SelectionCheckbox
				checked={volumeState === 'all'}
				indeterminate={volumeState === 'some'}
				disabled={editableVolumeCount === 0}
				ariaLabel={strings.broadcasts.programDialogSelectVolumeAria(volume.title)}
				onchange={(checked) => onToggleVolume(volume, checked)}
			/>
			<span
				class="relative flex h-14 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/50 bg-muted"
			>
				{#if volume.coverUrl}
					<img src={volume.coverUrl} alt="" class="h-full w-full object-cover" loading="lazy" />
				{:else}
					<ImageOff class="h-4 w-4 text-muted-foreground/60" />
				{/if}
			</span>
			<span class="min-w-0 flex-1">
				<span class="block truncate text-xs font-semibold">
					{volume.title}
				</span>
				<span class="block text-[10px] text-muted-foreground">
					{volumeLabel(volume)} · {formatPickerChapterCount(totalChapters)} · {strings.broadcasts.programVolumeTotal(
						formatDuration(volumeDuration)
					)}
				</span>
			</span>
		</label>
	</div>
	<div class="border-t border-border/50">
		{#each chapters as chapter (chapter.id)}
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
					ariaLabel={formatPickerChapterTitle(chapter)}
					onchange={(checked, shiftKey) => onToggleChapter(chapter.id, checked, shiftKey)}
				/>
				<span class="min-w-0 flex-1 break-words">
					{formatPickerChapterTitle(chapter)}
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
