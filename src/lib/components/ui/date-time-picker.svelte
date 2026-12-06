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
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { Button } from '$lib/components/ui/button';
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
	let hoursEl = $state<HTMLElement | null>(null);
	let minutesEl = $state<HTMLElement | null>(null);
	let hiddenInput = $state<HTMLInputElement | null>(null);

	const inputValue = $derived(format(selected));
	const displayValue = $derived(value ? display(parse(value)) : '');
	const draftDisplay = $derived(display(draft));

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

	$effect(() => {
		if (!open) return;
		draft.getHours();
		requestAnimationFrame(() => scrollColumn(hoursEl));
	});

	$effect(() => {
		if (!open) return;
		draft.getMinutes();
		requestAnimationFrame(() => scrollColumn(minutesEl));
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

	function openPicker() {
		draft = value ? parse(value) : new Date();
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
		open = true;
	}

	function chooseDay(date: Date) {
		draft = new Date(
			date.getFullYear(),
			date.getMonth(),
			date.getDate(),
			draft.getHours(),
			draft.getMinutes()
		);
	}

	function chooseHour(hour: number) {
		draft = new Date(
			draft.getFullYear(),
			draft.getMonth(),
			draft.getDate(),
			hour,
			draft.getMinutes()
		);
	}

	function chooseMinute(minute: number) {
		draft = new Date(
			draft.getFullYear(),
			draft.getMonth(),
			draft.getDate(),
			draft.getHours(),
			minute
		);
	}

	function moveMonth(delta: number) {
		const next = new Date(viewYear, viewMonth + delta, 1);
		viewYear = next.getFullYear();
		viewMonth = next.getMonth();
	}

	function setNow() {
		draft = new Date();
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
	}

	function confirm() {
		selected = draft;
		emit();
		open = false;
	}
</script>

<div class="space-y-1.5">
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
			{value ? displayValue : mode === 'date' ? 'Выберите дату' : 'Выберите дату и время'}
		</span>
		<ChevronDown class="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
	</button>

	{#if name}
		<input bind:this={hiddenInput} type="hidden" {name} value={inputValue} {required} />
	{/if}
</div>

<BaseModal
	bind:open
	title={mode === 'date' ? 'Выберите дату' : 'Выберите дату и время'}
	description={mode === 'date'
		? 'Выберите день в календаре.'
		: 'Нажмите на день, затем выберите часы и минуты.'}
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

			<div
				class="mt-3 grid grid-cols-7 text-center text-[10px] font-semibold text-muted-foreground"
			>
				{#each WEEKDAYS as day (day)}<span>{day}</span>{/each}
			</div>
			<div class="mt-1 grid grid-cols-7 gap-0.5">
				{#each days as cell, index (index)}
					{#if cell}
						<button
							type="button"
							class={cn(
								'flex h-9 items-center justify-center rounded-md text-xs font-medium transition',
								sameDay(cell.date, draft)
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
						<Clock class="h-3.5 w-3.5" /> Время
					</span>
					<button
						type="button"
						class="text-[11px] font-medium text-primary hover:underline"
						onclick={setNow}>Сейчас</button
					>
				</div>
				<div class="grid grid-cols-2 gap-2">
					<div class="min-w-0">
						<p class="mb-1 text-[10px] text-muted-foreground">Часы</p>
						<div bind:this={hoursEl} class="max-h-64 overflow-y-auto rounded-lg border">
							{#each Array.from({ length: 24 }, (_, i) => i) as hour (hour)}
								<button
									type="button"
									data-active={draft.getHours() === hour}
									class={cn(
										'flex h-8 w-full items-center justify-center text-xs tabular-nums',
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
						<p class="mb-1 text-[10px] text-muted-foreground">Минуты</p>
						<div bind:this={minutesEl} class="max-h-64 overflow-y-auto rounded-lg border">
							{#each Array.from({ length: 60 }, (_, i) => i) as minute (minute)}
								<button
									type="button"
									data-active={draft.getMinutes() === minute}
									class={cn(
										'flex h-8 w-full items-center justify-center text-xs tabular-nums',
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
			<span
				class="flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-2 font-mono text-xs font-semibold"
			>
				<Check class="h-3.5 w-3.5 text-primary" />
				{draftDisplay}
			</span>
			<div class="ml-auto flex items-center gap-2">
				<Button type="button" variant="outline" onclick={() => (open = false)}>Отмена</Button>
				<Button type="button" onclick={confirm}>Готово</Button>
			</div>
		</div>
	{/snippet}
</BaseModal>
