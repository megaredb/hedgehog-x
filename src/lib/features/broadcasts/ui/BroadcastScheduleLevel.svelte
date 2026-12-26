<script lang="ts">
	import { untrack } from 'svelte';
	import {
		DateTimePickerCalendar,
		DateTimePickerFooter,
		DateTimePickerTimePanel
	} from '$lib/shared/ui/date-time-picker-parts';
	import {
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

	function confirm() {
		nowMs = Date.now();
		if (isPickerDraftBeforeMin(draft, minDate, mode)) return;
		onConfirm(formatPickerDateValue(normalizePickerDate(draft, mode), mode));
	}
</script>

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

<div class="mt-4 border-t border-border/70 pt-4">
	<DateTimePickerFooter
		{draft}
		{mode}
		{minDate}
		disallowPast
		onnow={setNow}
		oncancel={onCancel}
		onconfirm={confirm}
	/>
</div>
