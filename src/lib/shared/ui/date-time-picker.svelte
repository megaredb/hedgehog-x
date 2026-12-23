<script lang="ts">
	import {
		CalendarDays,
		Check,
		ChevronDown,
		ChevronLeft,
		ChevronRight,
		Clock
	} from '@lucide/svelte';
	import { untrack } from 'svelte';
	import BaseModal from '$lib/shared/ui/overlay/BaseModal.svelte';
	import { Button } from '$lib/shared/ui/button';
	import { cn } from '$lib/shared/lib/utils';
	import {
		canMoveToPrevMonth,
		clampPickerDate,
		isPickerDayDisabled,
		isPickerHourDisabled,
		isPickerMinuteDisabled,
		normalizePickerDate,
		parsePickerDateString,
		resolveMinPickerDate
	} from '$lib/shared/ui/date-time-picker-utils';
	import { strings } from '$lib/shared/constants/strings';

	interface Props {
		name?: string;
		value?: string;
		label?: string;
		mode?: 'date' | 'datetime';
		required?: boolean;
		disallowPast?: boolean;
		min?: Date | string | null;
		onchange?: (value: string) => void;
	}

	let {
		name = '',
		value = $bindable(''),
		label = '',
		mode = 'datetime',
		required = false,
		disallowPast = false,
		min = null,
		onchange
	}: Props = $props();

	const MONTHS = strings.ui.months;
	const WEEKDAYS = strings.ui.weekdaysShort;

	function pad(value: number): string {
		return String(value).padStart(2, '0');
	}

	function parse(value: string): Date {
		return parsePickerDateString(value) ?? new Date();
	}

	function format(date: Date): string {
		const day = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
		return mode === 'date' ? day : day + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
	}

	function display(date: Date): string {
		const day = pad(date.getDate()) + '.' + pad(date.getMonth() + 1) + '.' + date.getFullYear();
		return mode === 'date' ? day : day + ', ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
	}

	function sameDay(a: Date, b: Date): boolean {
		return (
			a.getFullYear() === b.getFullYear() &&
			a.getMonth() === b.getMonth() &&
			a.getDate() === b.getDate()
		);
	}

	const initialDate = untrack(() => parse(value));
	let selected = $state<Date>(initialDate);
	let draft = $state<Date>(initialDate);
	let viewYear = $state(initialDate.getFullYear());
	let viewMonth = $state(initialDate.getMonth());
	let lastValue = $state(value);
	let open = $state(false);
	let nowMs = $state(Date.now());
	let hoursEl = $state<HTMLElement | null>(null);
	let minutesEl = $state<HTMLElement | null>(null);
	let hiddenInput = $state<HTMLInputElement | null>(null);
	let wrapperEl = $state<HTMLElement | null>(null);

	const minDate = $derived(resolveMinPickerDate({ disallowPast, min, mode, nowMs }));
	const canPrevMonth = $derived(canMoveToPrevMonth(viewYear, viewMonth, minDate));
	const draftIsBeforeMin = $derived(
		Boolean(minDate && normalizePickerDate(draft, mode).getTime() < minDate.getTime())
	);
	const inputValue = $derived(format(selected));
	const displayValue = $derived(value ? display(parse(value)) : '');
	const draftDisplay = $derived(display(draft));

	$effect(() => {
		if (!open || !disallowPast) return;
		nowMs = Date.now();
		const id = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(id);
	});

	$effect(() => {
		if (value === lastValue) return;
		lastValue = value;
		const next = parse(value);
		selected = next;
		viewYear = next.getFullYear();
		viewMonth = next.getMonth();
	});

	function scrollColumn(element: HTMLElement | null) {
		if (!element) return;
		const active = element.querySelector<HTMLElement>('[data-active="true"]');
		if (!active) return;
		element.scrollTop = Math.max(
			0,
			active.offsetTop - element.clientHeight / 2 + active.clientHeight / 2
		);
	}

	let wasOpen = false;
	$effect(() => {
		if (!open) {
			wasOpen = false;
			return;
		}
		if (wasOpen) return;
		wasOpen = true;
		requestAnimationFrame(() => {
			scrollColumn(hoursEl);
			scrollColumn(minutesEl);
		});
	});

	const days = $derived.by(() => {
		const first = new Date(viewYear, viewMonth, 1);
		const offset = (first.getDay() + 6) % 7;
		const count = new Date(viewYear, viewMonth + 1, 0).getDate();
		const cells: Array<{ day: number; date: Date } | null> = [];
		for (let i = 0; i < offset; i++) cells.push(null);
		for (let day = 1; day <= count; day++) {
			cells.push({ day, date: new Date(viewYear, viewMonth, day) });
		}
		while (cells.length % 7 !== 0) cells.push(null);
		return cells;
	});

	function emit() {
		const next = format(selected);
		value = next;
		lastValue = next;
		onchange?.(next);
		setTimeout(() => {
			const target = hiddenInput ?? wrapperEl;
			target?.dispatchEvent(new Event('input', { bubbles: true }));
			target?.dispatchEvent(new Event('change', { bubbles: true }));
		}, 0);
	}

	function openPicker() {
		nowMs = Date.now();
		const activeMin = resolveMinPickerDate({ disallowPast, min, mode, nowMs });
		const initial = value ? parse(value) : new Date(nowMs);
		draft = clampPickerDate(initial, activeMin, mode);
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
		open = true;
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
		requestAnimationFrame(() => {
			scrollColumn(hoursEl);
			scrollColumn(minutesEl);
		});
	}

	function chooseHour(hour: number) {
		if (isPickerHourDisabled(draft, hour, minDate)) return;
		const candidate = new Date(
			draft.getFullYear(),
			draft.getMonth(),
			draft.getDate(),
			hour,
			draft.getMinutes()
		);
		draft = clampPickerDate(candidate, minDate, mode);
		requestAnimationFrame(() => {
			scrollColumn(minutesEl);
		});
	}

	function chooseMinute(minute: number) {
		if (isPickerMinuteDisabled(draft, minute, minDate)) return;
		draft = new Date(
			draft.getFullYear(),
			draft.getMonth(),
			draft.getDate(),
			draft.getHours(),
			minute
		);
	}

	function moveMonth(delta: number) {
		if (delta < 0 && !canPrevMonth) return;
		const next = new Date(viewYear, viewMonth + delta, 1);
		viewYear = next.getFullYear();
		viewMonth = next.getMonth();
	}

	function setNow() {
		nowMs = Date.now();
		const activeMin = resolveMinPickerDate({ disallowPast, min, mode, nowMs });
		draft = clampPickerDate(new Date(nowMs), activeMin, mode);
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
		requestAnimationFrame(() => {
			scrollColumn(hoursEl);
			scrollColumn(minutesEl);
		});
	}

	function confirm() {
		if (disallowPast) nowMs = Date.now();
		const activeMin = resolveMinPickerDate({ disallowPast, min, mode, nowMs });
		if (activeMin && normalizePickerDate(draft, mode).getTime() < activeMin.getTime()) {
			return;
		}
		selected = draft;
		emit();
		open = false;
	}
</script>

<div bind:this={wrapperEl} class="space-y-1.5">
	{#if label}<span class="text-xs font-medium">{label}</span>{/if}
	<button
		type="button"
		class="flex h-10 w-full min-w-0 items-center gap-2 rounded-md border border-input bg-background px-3 text-left text-sm shadow-xs transition outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
		aria-haspopup="dialog"
		aria-expanded={open}
		onclick={openPicker}
	>
		<CalendarDays class="h-4 w-4 shrink-0 text-primary" />
		<span class={cn('min-w-0 truncate', !value && 'text-muted-foreground')}>
			{value ? displayValue : mode === 'date' ? strings.ui.pickDate : strings.ui.pickDateTime}
		</span>
		<ChevronDown class="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
	</button>

	{#if name}
		<input bind:this={hiddenInput} type="hidden" {name} value={inputValue} {required} />
	{/if}
</div>

<BaseModal
	bind:open
	title={mode === 'date' ? strings.ui.pickDate : strings.ui.pickDateTime}
	description={mode === 'date' ? strings.ui.pickDayHint : strings.ui.pickDayTimeHint}
	widthClass={mode === 'datetime' ? 'sm:max-w-2xl' : 'sm:max-w-md'}
>
	<div class="flex flex-col gap-4 sm:flex-row sm:items-start">
		<div class="min-w-0 flex-1">
			<div class="flex items-center justify-between">
				<div class="flex items-center gap-1.5 text-sm font-semibold">
					<CalendarDays class="h-4 w-4 text-primary" />
					<span>{MONTHS[viewMonth]} {viewYear}</span>
				</div>
				<div class="flex items-center gap-1">
					<button
						type="button"
						disabled={!canPrevMonth}
						class="flex h-7 w-7 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-35"
						aria-label={strings.ui.prevMonthAria}
						onclick={() => moveMonth(-1)}
					>
						<ChevronLeft class="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						class="flex h-7 w-7 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
						aria-label={strings.ui.nextMonthAria}
						onclick={() => moveMonth(1)}
					>
						<ChevronRight class="h-3.5 w-3.5" />
					</button>
				</div>
			</div>

			<div
				class="mt-3 grid grid-cols-7 text-center text-[10px] font-semibold text-muted-foreground"
			>
				{#each WEEKDAYS as day (day)}<span>{day}</span>{/each}
			</div>
			<div class="mt-1 grid grid-cols-7 gap-0.5">
				{#each days as cell, index (index)}
					{#if cell}
						{@const dayDisabled = isPickerDayDisabled(cell.date, minDate, mode)}
						<button
							type="button"
							disabled={dayDisabled}
							class={cn(
								'flex h-9 items-center justify-center rounded-md text-xs font-medium transition disabled:pointer-events-none disabled:opacity-35',
								sameDay(cell.date, draft)
									? 'bg-primary text-primary-foreground'
									: sameDay(cell.date, new Date())
										? 'bg-muted text-foreground'
										: 'hover:bg-muted'
							)}
							aria-label={strings.ui.selectDateAria(format(cell.date))}
							onclick={() => chooseDay(cell.date)}
						>
							{cell.day}
						</button>
					{:else}
						<span class="h-9"></span>
					{/if}
				{/each}
			</div>
		</div>

		{#if mode === 'datetime'}
			<div
				class="w-full shrink-0 border-t border-border/50 pt-3 sm:w-40 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4"
			>
				<div class="mb-2 flex items-center justify-between gap-2">
					<span class="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
						<Clock class="h-3.5 w-3.5" />
						{strings.ui.timeLabel}
					</span>
					<button
						type="button"
						class="text-[11px] font-medium text-primary hover:underline"
						onclick={setNow}>{disallowPast ? strings.ui.nearestBtn : strings.ui.nowBtn}</button
					>
				</div>
				<div class="grid grid-cols-2 gap-2">
					<div class="min-w-0">
						<p class="mb-1 text-[10px] text-muted-foreground">{strings.ui.hoursLabel}</p>
						<div
							bind:this={hoursEl}
							class="time-mini-scroll relative max-h-64 overflow-y-auto overscroll-contain rounded-lg border"
						>
							{#each Array.from({ length: 24 }, (_, i) => i) as hour (hour)}
								{@const hourDisabled = isPickerHourDisabled(draft, hour, minDate)}
								<button
									type="button"
									disabled={hourDisabled}
									data-active={draft.getHours() === hour}
									class={cn(
										'flex h-8 w-full items-center justify-center text-xs tabular-nums disabled:pointer-events-none disabled:opacity-35',
										draft.getHours() === hour
											? 'bg-primary/10 font-bold text-primary'
											: 'text-muted-foreground hover:bg-muted'
									)}
									onclick={() => chooseHour(hour)}
								>
									{pad(hour)}
								</button>
							{/each}
						</div>
					</div>
					<div class="min-w-0">
						<p class="mb-1 text-[10px] text-muted-foreground">{strings.ui.minutesLabel}</p>
						<div
							bind:this={minutesEl}
							class="time-mini-scroll relative max-h-64 overflow-y-auto overscroll-contain rounded-lg border"
						>
							{#each Array.from({ length: 60 }, (_, i) => i) as minute (minute)}
								{@const minuteDisabled = isPickerMinuteDisabled(draft, minute, minDate)}
								<button
									type="button"
									disabled={minuteDisabled}
									data-active={draft.getMinutes() === minute}
									class={cn(
										'flex h-8 w-full items-center justify-center text-xs tabular-nums disabled:pointer-events-none disabled:opacity-35',
										draft.getMinutes() === minute
											? 'bg-primary/10 font-bold text-primary'
											: 'text-muted-foreground hover:bg-muted'
									)}
									onclick={() => chooseMinute(minute)}
								>
									{pad(minute)}
								</button>
							{/each}
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>

	{#snippet footer()}
		<div class="flex w-full flex-wrap items-center justify-between gap-3">
			<div class="flex flex-col gap-1">
				<span
					class="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs font-semibold"
				>
					<Check class="h-3.5 w-3.5 text-primary" />
					{draftDisplay}
				</span>
				{#if draftIsBeforeMin}
					<span class="text-[11px] text-destructive">{strings.ui.pickFutureTimeError}</span>
				{/if}
			</div>
			<div class="ml-auto flex items-center gap-2">
				<Button type="button" variant="outline" onclick={() => (open = false)}
					>{strings.common.cancel}</Button
				>
				<Button type="button" disabled={draftIsBeforeMin} onclick={confirm}
					>{strings.ui.doneBtn}</Button
				>
			</div>
		</div>
	{/snippet}
</BaseModal>

<style>
	.time-mini-scroll {
		scrollbar-width: thin;
		scrollbar-color: color-mix(in oklch, var(--color-muted-foreground) 30%, transparent) transparent;
	}

	@supports selector(::-webkit-scrollbar) {
		.time-mini-scroll {
			scrollbar-width: auto;
			scrollbar-color: auto;
		}
		.time-mini-scroll::-webkit-scrollbar {
			width: 4px;
		}
		.time-mini-scroll::-webkit-scrollbar-track {
			background: transparent;
		}
		.time-mini-scroll::-webkit-scrollbar-thumb {
			border-radius: 9999px;
			background-color: color-mix(in oklch, var(--color-muted-foreground) 30%, transparent);
		}
		.time-mini-scroll:hover::-webkit-scrollbar-thumb {
			background-color: color-mix(in oklch, var(--color-muted-foreground) 50%, transparent);
		}
	}
</style>
