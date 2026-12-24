<script lang="ts">
	import { Plus, Timer } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import type { AdminChapterOption } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import {
		IllustrationTimingRowView,
		addIllustrationTimingRow,
		removeIllustrationTimingRow,
		setIllustrationTimingChapter,
		setIllustrationTimingSeconds,
		usedTimingChapterIds,
		type IllustrationTimingRow
	} from './dialog-parts';

	interface Props {
		chapters?: AdminChapterOption[];
		timings?: IllustrationTimingRow[];
		onchange?: (rows: IllustrationTimingRow[]) => void;
	}

	let { chapters = [], timings = $bindable([]), onchange }: Props = $props();

	function update(rows: IllustrationTimingRow[]) {
		timings = rows;
		onchange?.(rows);
	}

	function addTiming() {
		const next = addIllustrationTimingRow(timings, chapters);
		if (next) update(next);
	}
</script>

<div class="space-y-3 rounded-xl border border-border/60 p-3">
	<div>
		<p class="flex items-center gap-1.5 text-sm font-semibold">
			<Timer class="h-4 w-4 text-primary" />
			{adminStrings.timingEditorTitle}
		</p>
		<p class="mt-1 text-[11px] text-muted-foreground">
			{adminStrings.timingEditorHint}
		</p>
	</div>
	{#each timings as row, index (row.chapterId)}
		{@const reserved = usedTimingChapterIds(timings, row)}
		<IllustrationTimingRowView
			{row}
			{chapters}
			reservedChapterIds={reserved}
			onChapterChange={(chapterId) =>
				update(setIllustrationTimingChapter(timings, index, chapterId))}
			onSecondsChange={(seconds) => update(setIllustrationTimingSeconds(timings, index, seconds))}
			onRemove={() => update(removeIllustrationTimingRow(timings, index))}
		/>
	{/each}

	<Button
		type="button"
		size="sm"
		variant="outline"
		class="gap-1.5"
		onclick={addTiming}
		disabled={chapters.length === 0 || timings.length >= chapters.length}
	>
		<Plus class="h-3.5 w-3.5" />
		{adminStrings.timingEditorAddBtn}
	</Button>
</div>
