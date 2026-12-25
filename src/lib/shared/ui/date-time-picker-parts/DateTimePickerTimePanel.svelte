<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		PICKER_HOURS,
		PICKER_MINUTES,
		clampPickerDate,
		isPickerHourDisabled,
		isPickerMinuteDisabled,
		padPickerPart,
		type DateTimePickerMode
	} from '$lib/shared/ui/date-time-picker-utils';
	import DateTimePickerTimeColumn from './DateTimePickerTimeColumn.svelte';

	interface Props {
		draft?: Date;
		minDate: Date | null;
		mode: DateTimePickerMode;
		disallowPast: boolean;
		onnow: () => void;
	}

	let { draft = $bindable(new Date()), minDate, mode, disallowPast, onnow }: Props = $props();

	let panelEl = $state<HTMLElement | null>(null);

	function scrollColumn(column: 'hours' | 'minutes') {
		const element = panelEl?.querySelector<HTMLElement>(`[data-time-column="${column}"]`);
		if (!element) return;
		const active = element.querySelector<HTMLElement>('[data-active="true"]');
		if (!active) return;
		element.scrollTop = Math.max(
			0,
			active.offsetTop - element.clientHeight / 2 + active.clientHeight / 2
		);
	}

	$effect(() => {
		// Re-center the active row whenever the draft time or the day changes.
		void draft.getTime();
		const frame = requestAnimationFrame(() => {
			scrollColumn('hours');
			scrollColumn('minutes');
		});
		return () => cancelAnimationFrame(frame);
	});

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
</script>

<div
	bind:this={panelEl}
	class="w-full shrink-0 border-t border-border/50 pt-3 sm:w-40 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4"
>
	<div class="mb-2 flex items-center justify-between gap-2">
		<span class="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
			<Clock class="h-3.5 w-3.5" />
			{strings.ui.timeLabel}
		</span>
		<button
			type="button"
			class="inline-flex min-h-11 items-center rounded-full px-2 text-[11px] font-medium text-primary transition outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
			onclick={onnow}>{disallowPast ? strings.ui.nearestBtn : strings.ui.nowBtn}</button
		>
	</div>
	<div class="grid grid-cols-2 gap-2">
		<DateTimePickerTimeColumn
			column="hours"
			label={strings.ui.hoursLabel}
			values={PICKER_HOURS}
			active={draft.getHours()}
			isDisabled={(hour) => isPickerHourDisabled(draft, hour, minDate)}
			onselect={chooseHour}
			ariaLabel={(hour) => `${strings.ui.hoursLabel} ${padPickerPart(hour)}`}
		/>
		<DateTimePickerTimeColumn
			column="minutes"
			label={strings.ui.minutesLabel}
			values={PICKER_MINUTES}
			active={draft.getMinutes()}
			isDisabled={(minute) => isPickerMinuteDisabled(draft, minute, minDate)}
			onselect={chooseMinute}
			ariaLabel={(minute) => `${strings.ui.minutesLabel} ${padPickerPart(minute)}`}
		/>
	</div>
</div>
