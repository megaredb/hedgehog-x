<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { toggleAdScheduleDay } from '../ads-helpers';

	interface Props {
		days: number[];
	}

	let { days = $bindable() }: Props = $props();

	function toggleDay(day: number, target?: EventTarget | null) {
		days = toggleAdScheduleDay(days, day);
		notifyAutosave(target);
	}
</script>

<div class="space-y-1">
	<span class="text-xs text-muted-foreground">{adminStrings.adScheduleDaysLabel}</span>
	<div class="flex flex-wrap gap-1">
		{#each adminStrings.adWeekdays as day (day.value)}
			{@const isSelected = days.includes(day.value)}
			<button
				type="button"
				onclick={(event) => toggleDay(day.value, event.currentTarget)}
				class="h-7 min-w-9 rounded-md border px-2 text-[11px] font-medium transition {isSelected
					? 'border-primary bg-primary text-primary-foreground'
					: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
				aria-pressed={isSelected}
			>
				{day.label}
			</button>
		{/each}
	</div>
</div>
