<script lang="ts">
	import { untrack } from 'svelte';
	import { Check } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		DateTimePickerCalendar,
		DateTimePickerFooter,
		DateTimePickerTimePanel
	} from '$lib/shared/ui/date-time-picker-parts';
	import {
		formatPickerDateDisplay,
		clampPickerDate,
		formatPickerDateValue,
		isPickerDraftBeforeMin,
		normalizePickerDate,
		parsePickerDateString,
		resolveMinPickerDate
	} from '$lib/shared/ui/date-time-picker-utils';

	interface Props {
		value: string;
		onConfirm: (value: string) => void;
		onCancel: () => void;
	}

	let { value, onConfirm, onCancel }: Props = $props();

	const mode = 'datetime' as const;

	const initial = untrack(() => {
		const parsed = parsePickerDateString(value) ?? new Date();
		const minimum = resolveMinPickerDate({ disallowPast: true, mode, nowMs: Date.now() });
		return clampPickerDate(parsed, minimum, mode);
	});

	let nowMs = $state(Date.now());
	let draft = $state(initial);
	let viewYear = $state(initial.getFullYear());
	let viewMonth = $state(initial.getMonth());

	const minDate = $derived(resolveMinPickerDate({ disallowPast: true, mode, nowMs }));
	$effect(() => {
		nowMs = Date.now();
		const timer = setInterval(() => (nowMs = Date.now()), 30_000);
		return () => clearInterval(timer);
	});

	function setNow() {
		nowMs = Date.now();
		const next = resolveMinPickerDate({ disallowPast: true, mode, nowMs });
		draft = clampPickerDate(next ?? new Date(nowMs), next, mode);
		viewYear = draft.getFullYear();
		viewMonth = draft.getMonth();
	}

	const invalid = $derived(isPickerDraftBeforeMin(draft, minDate, mode));

	export function confirm() {
		nowMs = Date.now();
		if (isPickerDraftBeforeMin(draft, minDate, mode)) return;
		onConfirm(formatPickerDateValue(normalizePickerDate(draft, mode), mode));
	}
</script>

<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
	<span
		class="flex items-center gap-1.5 rounded-full bg-muted/50 px-3 py-2 font-mono text-xs font-semibold"
	>
		<Check class="h-3.5 w-3.5 text-primary" />
		{formatPickerDateDisplay(draft, mode)}
	</span>
	{#if mode === 'datetime'}
		<button
			type="button"
			class="inline-flex min-h-11 items-center rounded-full px-2 text-[11px] font-medium text-primary transition outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
			onclick={setNow}>{strings.ui.nearestBtn}</button
		>
	{/if}
</div>
{#if invalid}
	<p class="mb-2 text-[11px] text-destructive">{strings.ui.pickFutureTimeError}</p>
{/if}
<div class="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
	<div class="min-w-0 flex-1">
		<DateTimePickerCalendar
			bind:viewYear
			bind:viewMonth
			bind:draft
			{minDate}
			{mode}
			today={new Date(nowMs)}
			disallowPast
		/>
	</div>
	<div class="min-w-0">
		<DateTimePickerTimePanel bind:draft {minDate} {mode} />
	</div>
</div>

<div class="mt-4 border-t border-border/70 pt-4 max-[620px]:hidden">
	<DateTimePickerFooter
		{draft}
		{mode}
		{minDate}
		disallowPast
		showSelection={false}
		onnow={setNow}
		oncancel={onCancel}
		onconfirm={confirm}
	/>
</div>
