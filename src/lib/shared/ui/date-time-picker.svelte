<script lang="ts">
	import { untrack } from 'svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import {
		clampPickerDate,
		formatPickerDateDisplay,
		formatPickerDateValue,
		normalizePickerDate,
		parsePickerDateString,
		resolveMinPickerDate
	} from '$lib/shared/ui/date-time-picker-utils';
	import {
		DateTimePickerCalendar,
		DateTimePickerField,
		DateTimePickerFooter,
		DateTimePickerTimePanel
	} from './date-time-picker-parts';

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

	function parse(value: string): Date {
		return parsePickerDateString(value) ?? new Date();
	}

	const initialDate = untrack(() => parse(value));
	let selected = $state<Date>(initialDate);
	let draft = $state<Date>(initialDate);
	let viewYear = $state(initialDate.getFullYear());
	let viewMonth = $state(initialDate.getMonth());
	let lastValue = $state(value);
	let open = $state(false);
	let nowMs = $state(Date.now());
	let field = $state<{ notifyFormChange: () => void } | null>(null);

	const minDate = $derived(resolveMinPickerDate({ disallowPast, min, mode, nowMs }));
	const today = $derived(new Date(nowMs));
	const inputValue = $derived(formatPickerDateValue(selected, mode));
	const displayValue = $derived(value ? formatPickerDateDisplay(parse(value), mode) : '');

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

	function emit() {
		const next = formatPickerDateValue(selected, mode);
		value = next;
		lastValue = next;
		onchange?.(next);
		setTimeout(() => field?.notifyFormChange(), 0);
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

	function setNow() {
		nowMs = Date.now();
		const activeMin = resolveMinPickerDate({ disallowPast, min, mode, nowMs });
		draft = clampPickerDate(new Date(nowMs), activeMin, mode);
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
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

<DateTimePickerField
	bind:this={field}
	{label}
	{mode}
	{value}
	{displayValue}
	{inputValue}
	{open}
	{name}
	{required}
	onopen={openPicker}
/>

<BaseModal
	bind:open
	title={mode === 'date' ? strings.ui.pickDate : strings.ui.pickDateTime}
	description={mode === 'date' ? strings.ui.pickDayHint : strings.ui.pickDayTimeHint}
	widthClass={mode === 'datetime' ? 'sm:max-w-2xl' : 'sm:max-w-md'}
>
	<div class="flex flex-col gap-4 sm:flex-row sm:items-start">
		<div class="min-w-0 flex-1">
			<DateTimePickerCalendar bind:viewYear bind:viewMonth bind:draft {minDate} {mode} {today} />
		</div>

		{#if mode === 'datetime'}
			<DateTimePickerTimePanel bind:draft {minDate} {mode} {disallowPast} onnow={setNow} />
		{/if}
	</div>

	{#snippet footer()}
		<DateTimePickerFooter
			{draft}
			{mode}
			{minDate}
			oncancel={() => (open = false)}
			onconfirm={confirm}
		/>
	{/snippet}
</BaseModal>
