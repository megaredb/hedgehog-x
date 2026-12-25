<script lang="ts">
	import { X } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Label } from '$lib/shared/ui/label';
	import { EntitySelect } from '$lib/shared/ui/select-field';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { AdminChapterOption } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';
	import {
		clampTimingSliderSeconds,
		normalizeIllustrationTimingSeconds,
		timingDurationForChapter,
		type IllustrationTimingRow
	} from './illustration-timing';

	interface Props {
		row: IllustrationTimingRow;
		chapters: AdminChapterOption[];
		reservedChapterIds: ReadonlySet<string>;
		onChapterChange: (chapterId: string) => void;
		onSecondsChange: (seconds: string) => void;
		onRemove: () => void;
	}

	let { row, chapters, reservedChapterIds, onChapterChange, onSecondsChange, onRemove }: Props =
		$props();

	const seconds = $derived(normalizeIllustrationTimingSeconds(row.seconds));
	const duration = $derived(timingDurationForChapter(chapters, row.chapterId));
	const sliderValue = $derived(clampTimingSliderSeconds(row.seconds, duration));
	const chapterOptions = $derived(
		chapters.map((item) => ({
			value: item.id,
			label: `${adminStrings.timingEditorChapterPrefix}${item.chapterNumber} · ${item.title}`,
			disabled: reservedChapterIds.has(item.id)
		}))
	);
</script>

<div class="space-y-2 rounded-xl border border-border/50 bg-muted/20 p-3">
	<div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
		<div class="min-w-0 space-y-1">
			<Label class="text-[10px] text-muted-foreground"
				>{adminStrings.timingEditorChapterLabel}</Label
			>
			<EntitySelect
				width="full"
				value={row.chapterId}
				options={chapterOptions}
				ariaLabel={adminStrings.timingEditorChapterLabel}
				onValueChange={onChapterChange}
			/>
		</div>
		<span class="rounded-md bg-background px-2 py-1.5 font-mono text-[11px] font-semibold">
			{formatDuration(seconds)}
		</span>
	</div>

	<div class="flex items-center gap-2">
		<span class="w-10 shrink-0 text-right font-mono text-[10px] text-muted-foreground">00:00</span>
		<input
			type="range"
			min="0"
			max={duration}
			step="1"
			value={sliderValue}
			class="h-2 min-w-0 flex-1 cursor-pointer accent-primary"
			aria-label={adminStrings.timingEditorSliderAria}
			oninput={(event) => onSecondsChange(event.currentTarget.value)}
		/>
		<span class="w-12 shrink-0 font-mono text-[10px] text-muted-foreground"
			>{formatDuration(duration)}</span
		>
	</div>

	<div class="flex flex-wrap items-end gap-2">
		<div class="min-w-[150px] flex-1">
			<TimecodeInput
				label={adminStrings.timingEditorInputLabel}
				value={seconds}
				max={duration}
				onchange={(value) => onSecondsChange(String(value))}
			/>
		</div>

		<Button
			type="button"
			size="icon-sm"
			variant="ghost"
			title={adminStrings.timingEditorRemoveTitle}
			aria-label={adminStrings.timingEditorRemoveTitle}
			onclick={onRemove}
		>
			<X class="h-3.5 w-3.5" />
		</Button>
	</div>
</div>
