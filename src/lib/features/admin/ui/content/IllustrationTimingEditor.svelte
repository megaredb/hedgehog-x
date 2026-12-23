<script lang="ts">
	import { Plus, Timer, X } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Label } from '$lib/shared/ui/label';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { formatDuration } from '$lib/shared/lib/utils';
	import type { AdminChapterOption } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';

	interface TimingRow {
		chapterId: string;
		seconds: string;
	}

	interface Props {
		chapters?: AdminChapterOption[];
		timings?: TimingRow[];
		onchange?: (rows: TimingRow[]) => void;
	}

	let { chapters = [], timings = $bindable([]), onchange }: Props = $props();

	function update(rows: TimingRow[]) {
		timings = rows;
		onchange?.(rows);
	}

	function addTiming() {
		const used = new Set(timings.map((row) => row.chapterId));
		const chapter = chapters.find((item) => !used.has(item.id));
		if (chapter) update([...timings, { chapterId: chapter.id, seconds: '0' }]);
	}

	function removeTiming(index: number) {
		update(timings.filter((_, i) => i !== index));
	}

	function setChapter(index: number, chapterId: string) {
		update(timings.map((row, i) => (i === index ? { ...row, chapterId } : row)));
	}

	function setSeconds(index: number, seconds: string) {
		update(timings.map((row, i) => (i === index ? { ...row, seconds } : row)));
	}

	function durationFor(chapterId: string): number {
		return Math.max(
			1,
			Math.floor(chapters.find((item) => item.id === chapterId)?.durationSeconds ?? 1)
		);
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
		<div class="space-y-2 rounded-xl border border-border/50 bg-muted/20 p-3">
			<div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
				<div class="min-w-0 space-y-1">
					<Label class="text-[10px] text-muted-foreground"
						>{adminStrings.timingEditorChapterLabel}</Label
					>
					<select
						class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
						value={row.chapterId}
						onchange={(event) => setChapter(index, event.currentTarget.value)}
					>
						{#each chapters as item (item.id)}
							<option
								value={item.id}
								disabled={timings.some((other) => other.chapterId === item.id && other !== row)}
							>
								{adminStrings.timingEditorChapterPrefix}{item.chapterNumber} · {item.title}
							</option>
						{/each}
					</select>
				</div>
				<span class="rounded-md bg-background px-2 py-1.5 font-mono text-[11px] font-semibold">
					{formatDuration(Math.max(0, Math.floor(Number(row.seconds) || 0)))}
				</span>
			</div>

			<div class="flex items-center gap-2">
				<span class="w-10 shrink-0 text-right font-mono text-[10px] text-muted-foreground"
					>00:00</span
				>
				<input
					type="range"
					min="0"
					max={durationFor(row.chapterId)}
					step="1"
					value={Math.min(
						durationFor(row.chapterId),
						Math.max(0, Math.floor(Number(row.seconds) || 0))
					)}
					class="h-2 min-w-0 flex-1 cursor-pointer accent-primary"
					aria-label={adminStrings.timingEditorSliderAria}
					oninput={(event) => setSeconds(index, event.currentTarget.value)}
				/>
				<span class="w-12 shrink-0 font-mono text-[10px] text-muted-foreground"
					>{formatDuration(durationFor(row.chapterId))}</span
				>
			</div>

			<div class="flex flex-wrap items-end gap-2">
				<div class="min-w-[150px] flex-1">
					<TimecodeInput
						label={adminStrings.timingEditorInputLabel}
						value={Math.max(0, Math.floor(Number(row.seconds) || 0))}
						max={durationFor(row.chapterId)}
						onchange={(seconds) => setSeconds(index, String(seconds))}
					/>
				</div>

				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					title={adminStrings.timingEditorRemoveTitle}
					aria-label={adminStrings.timingEditorRemoveTitle}
					onclick={() => removeTiming(index)}
				>
					<X class="h-3.5 w-3.5" />
				</Button>
			</div>
		</div>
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
