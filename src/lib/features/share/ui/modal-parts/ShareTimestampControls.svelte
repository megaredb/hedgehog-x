<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';

	let {
		includeTimestamp,
		timeInputValue,
		onIncludeChange,
		onTimeInput,
		onTimeCommit,
		onResetToCurrent,
		onResetToStart
	}: {
		includeTimestamp: boolean;
		timeInputValue: string;
		onIncludeChange: (checked: boolean) => void;
		onTimeInput: (value: string) => void;
		onTimeCommit: () => void;
		onResetToCurrent: () => void;
		onResetToStart: () => void;
	} = $props();
</script>

<div class="space-y-2 border-t border-border/40 pt-2">
	<div class="flex items-center justify-between">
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

		<div class="flex items-center gap-1.5">
			<Input
				type="text"
				class="h-7 w-20 px-2 py-0 text-center font-mono text-xs font-semibold"
				placeholder={strings.share.timePlaceholder}
				value={timeInputValue}
				oninput={(e) => onTimeInput(e.currentTarget.value)}
				onblur={onTimeCommit}
				onkeydown={(e) => {
					if (e.key === 'Enter') onTimeCommit();
				}}
			/>
		</div>
	</div>

	<div class="flex items-center justify-end gap-2">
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
