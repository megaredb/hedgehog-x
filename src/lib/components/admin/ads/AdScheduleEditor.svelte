<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import type { AdSchedule } from '$lib/ads/types';
	import { notifyAutosave } from '$lib/actions/autosave';
	import adminStrings from '$lib/constants/strings-admin';

	interface Props {
		schedule: AdSchedule;
		label?: string;
	}

	let { schedule = $bindable(), label = adminStrings.adScheduleDefaultLabel }: Props = $props();

	const weekdays = adminStrings.adWeekdays;

	function toggleDay(day: number, target?: EventTarget | null) {
		schedule.days = schedule.days.includes(day)
			? schedule.days.filter((value) => value !== day)
			: [...schedule.days, day].sort((a, b) => a - b);
		notifyAutosave(target);
	}
</script>

<div class="space-y-3 rounded-xl border bg-muted/20 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<p class="text-xs font-semibold">{label}</p>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.adScheduleTimezoneHint}
			</p>
		</div>
		<label class="flex items-center gap-2 text-xs text-muted-foreground">
			{adminStrings.adScheduleEnabledLabel}
			<Switch
				bind:checked={schedule.enabled}
				aria-label={`${label}${adminStrings.adScheduleEnableAriaSuffix}`}
			/>
		</label>
	</div>

	{#if schedule.enabled}
		<div class="grid gap-2 sm:grid-cols-2">
			<div class="space-y-1">
				<Label class="text-xs">{adminStrings.adScheduleStartDate}</Label>
				<DateTimePicker mode="date" bind:value={schedule.startsAt} />
			</div>
			<div class="space-y-1">
				<Label class="text-xs">{adminStrings.adScheduleEndDate}</Label>
				<DateTimePicker mode="date" bind:value={schedule.endsAt} />
			</div>
			<div class="space-y-1">
				<Label class="text-xs">{adminStrings.adScheduleStartTime}</Label>
				<Input type="time" bind:value={schedule.startTime} class="text-xs" />
			</div>
			<div class="space-y-1">
				<Label class="text-xs">{adminStrings.adScheduleEndTime}</Label>
				<Input type="time" bind:value={schedule.endTime} class="text-xs" />
			</div>
		</div>

		<div class="space-y-1">
			<span class="text-xs text-muted-foreground">{adminStrings.adScheduleDaysLabel}</span>
			<div class="flex flex-wrap gap-1">
				{#each weekdays as day (day.value)}
					<button
						type="button"
						onclick={(event) => toggleDay(day.value, event.currentTarget)}
						class="h-7 min-w-9 rounded-md border px-2 text-[11px] font-medium transition {schedule.days.includes(
							day.value
						)
							? 'border-primary bg-primary text-primary-foreground'
							: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
						aria-pressed={schedule.days.includes(day.value)}
					>
						{day.label}
					</button>
				{/each}
			</div>
		</div>

		<p class="text-[11px] text-muted-foreground">
			{adminStrings.adScheduleEmptyHint}
		</p>
	{/if}
</div>
