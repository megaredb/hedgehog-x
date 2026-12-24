<script lang="ts">
	import { WheelPicker } from '@uinstinct/svelte-wheel-picker';
	import { cn } from '$lib/shared/lib/cn';
	import {
		SLEEP_TIMER_PRESETS,
		SLEEP_TIMER_QUICK_PRESETS,
		sleepDurationShortLabel,
		type SleepDuration
	} from './sleep-timer';

	interface Props {
		value: SleepDuration;
		onValueChange: (value: SleepDuration) => void;
	}

	let { value, onValueChange }: Props = $props();
</script>

<!-- 3D Cylindrical Wheel Picker -->
<div class="flex flex-col items-center gap-4 py-4">
	<WheelPicker
		options={SLEEP_TIMER_PRESETS}
		{value}
		onValueChange={(val: SleepDuration | undefined) => {
			if (val !== undefined) onValueChange(val);
		}}
		cylindrical={true}
		optionItemHeight={40}
		classNames={{
			wrapper: 'w-full rounded-md bg-muted/20 border border-border/50',
			option: 'font-mono font-semibold transition-colors',
			selection: 'bg-primary/10 border-y border-primary/40 rounded-sm'
		}}
	/>

	<!-- Quick Preset Buttons -->
	<div class="flex w-full flex-wrap items-center justify-center gap-2 pt-2">
		{#each SLEEP_TIMER_QUICK_PRESETS as preset (preset)}
			<button
				type="button"
				onclick={() => onValueChange(preset)}
				class={cn(
					'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-all',
					value === preset
						? 'border-primary bg-primary text-primary-foreground'
						: 'border-border bg-muted/40 text-muted-foreground hover:bg-muted'
				)}
			>
				{sleepDurationShortLabel(preset)}
			</button>
		{/each}
	</div>
</div>
