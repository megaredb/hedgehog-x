<script lang="ts">
	import { Input } from '$lib/components/ui/input';
	import DateTimePicker from '$lib/components/ui/date-time-picker.svelte';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import type { AdSchedule } from '$lib/ads/types';

	interface Props {
		schedule: AdSchedule;
		label?: string;
	}

	let { schedule = $bindable(), label = 'Расписание показа' }: Props = $props();

	const weekdays = [
		{ value: 1, label: 'Пн' },
		{ value: 2, label: 'Вт' },
		{ value: 3, label: 'Ср' },
		{ value: 4, label: 'Чт' },
		{ value: 5, label: 'Пт' },
		{ value: 6, label: 'Сб' },
		{ value: 7, label: 'Вс' }
	];

	function toggleDay(day: number) {
		schedule.days = schedule.days.includes(day)
			? schedule.days.filter((value) => value !== day)
			: [...schedule.days, day].sort((a, b) => a - b);
	}
</script>

<div class="space-y-3 rounded-xl border bg-muted/20 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<p class="text-xs font-semibold">{label}</p>
			<p class="text-[11px] text-muted-foreground">
				Московское время. Вне окна блок не показывается.
			</p>
		</div>
		<label class="flex items-center gap-2 text-xs text-muted-foreground">
			Включено
			<Switch bind:checked={schedule.enabled} aria-label={`${label}: включить`} />
		</label>
	</div>

	{#if schedule.enabled}
		<div class="grid gap-2 sm:grid-cols-2">
			<div class="space-y-1">
				<Label class="text-xs">С даты</Label>
				<DateTimePicker mode="date" bind:value={schedule.startsAt} />
			</div>
			<div class="space-y-1">
				<Label class="text-xs">По дату</Label>
				<DateTimePicker mode="date" bind:value={schedule.endsAt} />
			</div>
			<div class="space-y-1">
				<Label class="text-xs">С времени</Label>
				<Input type="time" bind:value={schedule.startTime} class="text-xs" />
			</div>
			<div class="space-y-1">
				<Label class="text-xs">До времени</Label>
				<Input type="time" bind:value={schedule.endTime} class="text-xs" />
			</div>
		</div>

		<div class="space-y-1">
			<span class="text-xs text-muted-foreground">Дни недели (ничего не выбрано — все)</span>
			<div class="flex flex-wrap gap-1">
				{#each weekdays as day (day.value)}
					<button
						type="button"
						onclick={() => toggleDay(day.value)}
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
			Пустые даты и время — без ограничения. Окно через полночь поддерживается (например,
			22:00–02:00).
		</p>
	{/if}
</div>
