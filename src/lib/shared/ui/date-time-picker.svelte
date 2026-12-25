<script lang="ts">
	import { untrack } from 'svelte';
	import { Check } from '@lucide/svelte';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { strings } from '$lib/shared/constants';
	import {
		clampPickerDate,
		formatPickerDateDisplay,
		formatPickerDateValue,
		isPickerDraftBeforeMin,
		normalizePickerDate,
		parsePickerDateString,
		parsePickerTimeString,
		resolveMinPickerDate,
		type DateTimePickerMode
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
		mode?: DateTimePickerMode;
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
		disallowPast = true,
		min = null,
		onchange
	}: Props = $props();

	function parse(value: string): Date {
		return (
			(mode === 'time' ? parsePickerTimeString(value) : parsePickerDateString(value)) ?? new Date()
		);
	}

	const initialDate = untrack(() => parse(value));
	let selected = $state<Date>(initialDate);
	let draft = $state<Date>(initialDate);
	let viewYear = $state(initialDate.getFullYear());
	let viewMonth = $state(initialDate.getMonth());
	let lastValue = $state(value);
	let open = $state(false);
	let compact = $state(false);
	let dateTimeStep = $state(1);
	let nowMs = $state(Date.now());
	let field = $state<{ notifyFormChange: () => void } | null>(null);

	const restrictPast = $derived(disallowPast && mode !== 'time');
	const minDate = $derived(resolveMinPickerDate({ disallowPast: restrictPast, min, mode, nowMs }));
	const today = $derived(new Date(nowMs));
	const inputValue = $derived(formatPickerDateValue(selected, mode));
	const displayValue = $derived(value ? formatPickerDateDisplay(parse(value), mode) : '');
	const compactDateTime = $derived(compact && mode === 'datetime');
	const compactInvalid = $derived(isPickerDraftBeforeMin(draft, minDate, mode));

	$effect(() => subscribeCompactViewport((next) => (compact = next)));

	$effect(() => {
		if (!open || !restrictPast) return;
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
		const activeMin = resolveMinPickerDate({ disallowPast: restrictPast, min, mode, nowMs });
		const initial = value ? parse(value) : new Date(nowMs);
		draft = clampPickerDate(initial, activeMin, mode);
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
		dateTimeStep = 1;
		open = true;
	}

	function setNow() {
		nowMs = Date.now();
		const activeMin = resolveMinPickerDate({ disallowPast: restrictPast, min, mode, nowMs });
		draft = clampPickerDate(new Date(nowMs), activeMin, mode);
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
	}

	function confirm() {
		if (restrictPast) nowMs = Date.now();
		const activeMin = resolveMinPickerDate({ disallowPast: restrictPast, min, mode, nowMs });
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

{#if compactDateTime}
	<BottomDrawer
		{open}
		title={dateTimeStep === 1 ? strings.ui.pickDate : strings.ui.pickTime}
		description={dateTimeStep === 1 ? strings.ui.pickDateStepHint : strings.ui.pickTimeStepHint}
		onCloseRequest={() => (open = false)}
	>
		{#if dateTimeStep === 1}
			<DateTimePickerCalendar
				bind:viewYear
				bind:viewMonth
				bind:draft
				{minDate}
				{mode}
				{today}
				{disallowPast}
			/>
		{:else}
			<DateTimePickerTimePanel bind:draft {minDate} {mode} />
		{/if}

		{#snippet footer()}
			<div class="flex flex-col gap-2">
				<div class="flex flex-col gap-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-2 font-mono text-xs font-semibold"
						>
							<Check class="h-3.5 w-3.5 text-primary" />
							{formatPickerDateDisplay(draft, mode)}
						</span>
						{#if dateTimeStep === 2}
							<button
								type="button"
								class="inline-flex min-h-11 items-center rounded-full px-2 text-[11px] font-medium text-primary transition outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
								onclick={setNow}>{disallowPast ? strings.ui.nearestBtn : strings.ui.nowBtn}</button
							>
						{/if}
					</div>
					{#if compactInvalid}
						<span class="text-[11px] text-destructive">
							{strings.ui.pickFutureTimeError}
						</span>
					{/if}
				</div>
				{#if dateTimeStep === 1}
					<div class="flex gap-2">
						<Button type="button" variant="outline" class="flex-1" onclick={() => (open = false)}>
							{strings.common.cancel}
						</Button>
						<Button type="button" class="flex-1" onclick={() => (dateTimeStep = 2)}>
							{strings.ui.dateTimeNext}
						</Button>
					</div>
				{:else}
					<div class="flex gap-2">
						<Button
							type="button"
							variant="outline"
							class="flex-1"
							onclick={() => (dateTimeStep = 1)}
						>
							{strings.ui.dateTimeBack}
						</Button>
						<Button type="button" class="flex-1" disabled={compactInvalid} onclick={confirm}>
							{strings.ui.doneBtn}
						</Button>
					</div>
				{/if}
			</div>
		{/snippet}
	</BottomDrawer>
{/if}

{#if !compactDateTime}
	<BaseModal
		bind:open
		title={mode === 'date'
			? strings.ui.pickDate
			: mode === 'time'
				? strings.ui.pickTime
				: strings.ui.pickDateTime}
		widthClass={mode === 'datetime' ? 'sm:max-w-2xl' : 'sm:max-w-md'}
	>
		<div class="flex flex-col gap-4 sm:flex-row sm:items-start">
			{#if mode !== 'time'}
				<div class="min-w-0 flex-1">
					<DateTimePickerCalendar
						bind:viewYear
						bind:viewMonth
						bind:draft
						{minDate}
						{mode}
						{today}
						{disallowPast}
					/>
				</div>
			{/if}

			{#if mode !== 'date'}
				<DateTimePickerTimePanel bind:draft {minDate} {mode} />
			{/if}
		</div>

		{#snippet footer()}
			<DateTimePickerFooter
				{draft}
				{mode}
				{minDate}
				{disallowPast}
				onnow={setNow}
				oncancel={() => (open = false)}
				onconfirm={confirm}
			/>
		{/snippet}
	</BaseModal>
{/if}
