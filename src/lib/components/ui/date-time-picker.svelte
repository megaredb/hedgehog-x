<script lang="ts">
	import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock } from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { cn } from '$lib/utils';

	interface Props {
		name?: string;
		value?: string;
		label?: string;
		mode?: 'date' | 'datetime';
		required?: boolean;
		onchange?: (value: string) => void;
	}

	let {
		name = '',
		value = $bindable(''),
		label = '',
		mode = 'datetime',
		required = false,
		onchange
	}: Props = $props();

	const MONTHS = [
		'Январь',
		'Февраль',
		'Март',
		'Апрель',
		'Май',
		'Июнь',
		'Июль',
		'Август',
		'Сентябрь',
		'Октябрь',
		'Ноябрь',
		'Декабрь'
	];
	const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

	function pad(value: number): string {
		return String(value).padStart(2, '0');
	}

	function parse(value: string): Date {
		const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value);
		if (match) {
			const date = new Date(
				Number(match[1]),
				Number(match[2]) - 1,
				Number(match[3]),
				Number(match[4] ?? 0),
				Number(match[5] ?? 0)
			);
			if (!Number.isNaN(date.getTime())) return date;
		}
		return new Date();
	}

	function format(date: Date): string {
		const day = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
		return mode === 'date' ? day : day + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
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
	let viewYear = $state(initialDate.getFullYear());
	let viewMonth = $state(initialDate.getMonth());
	let lastValue = $state(value);
	let hoursEl = $state<HTMLElement | null>(null);
	let minutesEl = $state<HTMLElement | null>(null);
	let hiddenInput = $state<HTMLInputElement | null>(null);

	const inputValue = $derived(format(selected));

	$effect(() => {
		if (value === lastValue) return;
		lastValue = value;
		const next = parse(value);
		selected = next;
		viewYear = next.getFullYear();
		viewMonth = next.getMonth();
	});

	$effect(() => {
		if (!hoursEl) return;
		const active = hoursEl.querySelector<HTMLElement>('[data-active="true"]');
		active?.scrollIntoView({ block: 'center' });
	});
	$effect(() => {
		if (!minutesEl) return;
		const active = minutesEl.querySelector<HTMLElement>('[data-active="true"]');
		active?.scrollIntoView({ block: 'center' });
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
			hiddenInput?.dispatchEvent(new Event('input', { bubbles: true }));
			hiddenInput?.dispatchEvent(new Event('change', { bubbles: true }));
		}, 0);
	}

	function chooseDay(date: Date) {
		selected = new Date(
			date.getFullYear(),
			date.getMonth(),
			date.getDate(),
			selected.getHours(),
			selected.getMinutes()
		);
		emit();
	}

	function chooseHour(hour: number) {
		selected = new Date(
			selected.getFullYear(),
			selected.getMonth(),
			selected.getDate(),
			hour,
			selected.getMinutes()
		);
		emit();
	}

	function chooseMinute(minute: number) {
		selected = new Date(
			selected.getFullYear(),
			selected.getMonth(),
			selected.getDate(),
			selected.getHours(),
			minute
		);
		emit();
	}

	function moveMonth(delta: number) {
		const next = new Date(viewYear, viewMonth + delta, 1);
		viewYear = next.getFullYear();
		viewMonth = next.getMonth();
	}

	function setNow() {
		selected = new Date();
		viewYear = selected.getFullYear();
		viewMonth = selected.getMonth();
		emit();
	}
</script>

<div class="space-y-1.5">
	{#if label}<span class="text-xs font-medium">{label}</span>{/if}
	<div class="rounded-xl border border-border/60 bg-card p-3">
		<div class="flex items-center justify-between">
			<div class="flex items-center gap-1.5 text-sm font-semibold">
				<CalendarDays class="h-4 w-4 text-primary" />
				<span>{MONTHS[viewMonth]} {viewYear}</span>
			</div>
			<div class="flex items-center gap-1">
				<button
					type="button"
					class="flex h-7 w-7 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
					aria-label="Предыдущий месяц"
					onclick={() => moveMonth(-1)}
				>
					<ChevronLeft class="h-3.5 w-3.5" />
				</button>
				<button
					type="button"
					class="flex h-7 w-7 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
					aria-label="Следующий месяц"
					onclick={() => moveMonth(1)}
				>
					<ChevronRight class="h-3.5 w-3.5" />
				</button>
			</div>
		</div>

		<div class="mt-2 grid grid-cols-7 text-center text-[10px] font-semibold text-muted-foreground">
			{#each WEEKDAYS as day (day)}<span>{day}</span>{/each}
		</div>
		<div class="mt-1 grid grid-cols-7 gap-0.5">
			{#each days as cell, index (index)}
				{#if cell}
					<button
						type="button"
						class={cn(
							'flex h-8 items-center justify-center rounded-md text-xs font-medium transition',
							sameDay(cell.date, selected)
								? 'bg-primary text-primary-foreground'
								: sameDay(cell.date, new Date())
									? 'bg-muted text-foreground'
									: 'hover:bg-muted'
						)}
						aria-label={'Выбрать ' + format(cell.date)}
						onclick={() => chooseDay(cell.date)}
					>
						{cell.day}
					</button>
				{:else}
					<span class="h-8"></span>
				{/if}
			{/each}
		</div>

		{#if mode === 'datetime'}
			<div class="mt-3 border-t border-border/50 pt-3">
				<div class="mb-1.5 flex items-center justify-between">
					<span class="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
						<Clock class="h-3.5 w-3.5" /> Время
					</span>
					<button
						type="button"
						class="text-[11px] font-medium text-primary hover:underline"
						onclick={setNow}>Сейчас</button
					>
				</div>
				<div class="grid grid-cols-2 gap-2">
					<div>
						<p class="mb-1 text-[10px] text-muted-foreground">Часы</p>
						<div bind:this={hoursEl} class="max-h-28 overflow-y-auto rounded-lg border">
							{#each Array.from({ length: 24 }, (_, i) => i) as hour (hour)}
								<button
									type="button"
									data-active={selected.getHours() === hour}
									class={cn(
										'flex h-7 w-full items-center justify-center text-xs tabular-nums',
										selected.getHours() === hour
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
					<div>
						<p class="mb-1 text-[10px] text-muted-foreground">Минуты</p>
						<div bind:this={minutesEl} class="max-h-28 overflow-y-auto rounded-lg border">
							{#each Array.from({ length: 60 }, (_, i) => i) as minute (minute)}
								<button
									type="button"
									data-active={selected.getMinutes() === minute}
									class={cn(
										'flex h-7 w-full items-center justify-center text-xs tabular-nums',
										selected.getMinutes() === minute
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

		<div class="mt-3 flex items-center justify-between rounded-lg bg-muted/50 px-2.5 py-2">
			<span class="text-[11px] text-muted-foreground">Выбрано</span>
			<span class="flex items-center gap-1 font-mono text-xs font-semibold">
				<Check class="h-3.5 w-3.5 text-primary" />
				{inputValue.replace('T', ' · ')}
			</span>
		</div>
	</div>
	{#if name}
		<input bind:this={hiddenInput} type="hidden" {name} value={inputValue} {required} />
	{/if}
</div>
