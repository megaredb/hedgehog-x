<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Slider } from '$lib/shared/ui/slider';
	import { formatShareTime } from '$lib/shared/lib/share.js';

	let {
		includeTimestamp,
		timeInputValue,
		maxDuration,
		timestampSeconds,
		endSeconds,
		hasEnd,
		onIncludeChange,
		onTimeInput,
		onTimeCommit,
		onTimestampChange,
		onResetToCurrent,
		onResetToStart,
		onToggleEnd,
		onEndChange
	}: {
		includeTimestamp: boolean;
		timeInputValue: string;
		maxDuration: number;
		timestampSeconds: number;
		endSeconds: number;
		hasEnd: boolean;
		onIncludeChange: (checked: boolean) => void;
		onTimeInput: (value: string) => void;
		onTimeCommit: () => void;
		onTimestampChange: (seconds: number) => void;
		onResetToCurrent: () => void;
		onResetToStart: () => void;
		onToggleEnd: (checked: boolean) => void;
		onEndChange: (seconds: number) => void;
	} = $props();

	const sliderMax = $derived(Math.max(1, maxDuration));
</script>

<div class="space-y-3 border-t border-border/40 pt-3">
	<div class="flex items-center justify-between gap-2">
		<label
			for="share-timestamp-toggle"
			class="flex cursor-pointer items-center gap-2 text-xs font-medium select-none"
		>
			<input
				type="checkbox"
				id="share-timestamp-toggle"
				checked={includeTimestamp}
				onchange={(e) => onIncludeChange(e.currentTarget.checked)}
				class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
			/>
			<span class="flex items-center gap-1">
				<Clock class="h-3.5 w-3.5 text-muted-foreground" />
				<span>{strings.share.setTimestamp}</span>
			</span>
		</label>

		<Input
			type="text"
			aria-label={strings.share.setTimestamp}
			class="h-8 w-20 px-2 py-0 text-center font-mono text-xs font-semibold"
			placeholder={strings.share.timePlaceholder}
			value={timeInputValue}
			oninput={(e) => onTimeInput(e.currentTarget.value)}
			onblur={onTimeCommit}
			onkeydown={(e) => {
				if (e.key === 'Enter') onTimeCommit();
			}}
		/>
	</div>

	<div class="space-y-1.5">
		<Slider
			type="single"
			min={0}
			max={sliderMax}
			step={1}
			value={Math.min(timestampSeconds, sliderMax)}
			disabled={!includeTimestamp}
			onValueChange={(value) => {
				if (typeof value === 'number') onTimestampChange(value);
			}}
			aria-label="Начало фрагмента"
		/>
		<div class="flex items-center justify-between text-[11px] text-muted-foreground">
			<span>Начало: {formatShareTime(timestampSeconds)}</span>
			<span>Длительность: {formatShareTime(maxDuration)}</span>
		</div>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2">
		<label class="flex cursor-pointer items-center gap-2 text-xs font-medium select-none">
			<input
				type="checkbox"
				checked={hasEnd}
				onchange={(e) => onToggleEnd(e.currentTarget.checked)}
				class="h-4 w-4 rounded border-input text-primary focus:ring-primary"
			/>
			Указать конец
		</label>
		<div class="flex items-center gap-1.5">
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class="h-6 px-2 text-[11px] text-primary hover:underline"
				onclick={onResetToCurrent}
			>
				{strings.share.resetToCurrent}
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				class="h-6 px-2 text-[11px] text-muted-foreground hover:underline"
				onclick={onResetToStart}
			>
				{strings.share.startOfChapter}
			</Button>
		</div>
	</div>

	{#if hasEnd}
		<div class="space-y-1.5 rounded-xl border border-border/50 bg-muted/20 p-3">
			<div class="text-[11px] font-medium text-muted-foreground">Конец фрагмента</div>
			<Slider
				type="single"
				min={0}
				max={sliderMax}
				step={1}
				value={Math.min(endSeconds, sliderMax)}
				disabled={!includeTimestamp}
				onValueChange={(value) => {
					if (typeof value === 'number') onEndChange(value);
				}}
				aria-label="Конец фрагмента"
			/>
			<div class="flex items-center justify-between text-[11px] text-muted-foreground">
				<span>{formatShareTime(endSeconds)}</span>
				<span>{formatShareTime(Math.max(0, endSeconds - timestampSeconds))}</span>
			</div>
		</div>
	{/if}
</div>
