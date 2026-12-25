<script lang="ts">
	import { CalendarDays, ChevronLeft, ChevronRight } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { cn } from '$lib/shared/lib/cn';
	import { strings } from '$lib/shared/constants';
	import {
		buildPickerMonthDays,
		canMoveToPrevMonth,
		clampPickerDate,
		formatPickerDateDisplay,
		isPickerDayDisabled,
		isSamePickerDay,
		shiftPickerMonth,
		type DateTimePickerMode
	} from '$lib/shared/ui/date-time-picker-utils';

	interface Props {
		viewYear?: number;
		viewMonth?: number;
		draft?: Date;
		minDate: Date | null;
		mode: DateTimePickerMode;
		today?: Date;
		disallowPast?: boolean;
	}

	const initial = new Date();
	let {
		viewYear = $bindable(initial.getFullYear()),
		viewMonth = $bindable(initial.getMonth()),
		draft = $bindable(initial),
		minDate,
		mode,
		today = initial,
		disallowPast = false
	}: Props = $props();

	const MONTHS = strings.ui.months;
	const WEEKDAYS = strings.ui.weekdaysShort;

	const days = $derived(buildPickerMonthDays(viewYear, viewMonth));
	const canPrevMonth = $derived(canMoveToPrevMonth(viewYear, viewMonth, minDate));
	const todayStart = $derived(
		new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
	);

	function moveMonth(delta: number) {
		if (delta < 0 && !canPrevMonth) return;
		const next = shiftPickerMonth(viewYear, viewMonth, delta);
		viewYear = next.year;
		viewMonth = next.month;
	}

	function chooseDay(date: Date) {
		if (isPickerDayDisabled(date, minDate, mode)) return;
		const candidate = new Date(
			date.getFullYear(),
			date.getMonth(),
			date.getDate(),
			draft.getHours(),
			draft.getMinutes()
		);
		draft = clampPickerDate(candidate, minDate, mode);
	}
</script>

<div>
	<div class="flex items-center justify-between">
		<div class="flex items-center gap-1.5 text-sm font-semibold">
			<CalendarDays class="h-4 w-4 text-primary" />
			<span>{MONTHS[viewMonth]} {viewYear}</span>
		</div>
		<div class="flex items-center gap-1">
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				class="h-7 w-7 max-sm:h-11 max-sm:w-11"
				disabled={!canPrevMonth}
				aria-label={strings.ui.prevMonthAria}
				onclick={() => moveMonth(-1)}
			>
				<ChevronLeft class="h-3.5 w-3.5" />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				class="h-7 w-7 max-sm:h-11 max-sm:w-11"
				aria-label={strings.ui.nextMonthAria}
				onclick={() => moveMonth(1)}
			>
				<ChevronRight class="h-3.5 w-3.5" />
			</Button>
		</div>
	</div>

	<div class="mt-3 grid grid-cols-7 text-center text-[10px] font-semibold text-muted-foreground">
		{#each WEEKDAYS as day (day)}<span>{day}</span>{/each}
	</div>
	<div class="mt-1 grid grid-cols-7 gap-0.5">
		{#each days as cell, index (index)}
			{#if cell}
				{@const dayDisabled =
					isPickerDayDisabled(cell.date, minDate, mode) ||
					(disallowPast &&
						new Date(cell.date.getFullYear(), cell.date.getMonth(), cell.date.getDate()).getTime() <
							todayStart)}
				{@const selected = isSamePickerDay(cell.date, draft)}
				{@const isToday = isSamePickerDay(cell.date, today)}
				<button
					type="button"
					disabled={dayDisabled}
					class={cn(
						'flex h-9 items-center justify-center rounded-full text-xs font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-35 max-sm:h-11',
						selected
							? 'bg-primary text-primary-foreground'
							: isToday
								? 'bg-muted text-foreground'
								: 'hover:bg-muted'
					)}
					aria-label={strings.ui.selectDateAria(formatPickerDateDisplay(cell.date, 'date'))}
					aria-pressed={selected}
					aria-current={isToday ? 'date' : undefined}
					onclick={() => chooseDay(cell.date)}
				>
					{cell.day}
				</button>
			{:else}
				<span class="h-9 max-sm:h-11"></span>
			{/if}
		{/each}
	</div>
</div>
