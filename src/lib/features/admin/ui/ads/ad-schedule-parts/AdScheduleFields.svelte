<script lang="ts">
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import { Label } from '$lib/shared/ui/label';
	import type { AdSchedule } from '$lib/entities/ad';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		schedule: AdSchedule;
	}

	let { schedule = $bindable() }: Props = $props();
</script>

<div class="grid gap-2 sm:grid-cols-2">
	<div class="space-y-1">
		<Label class="text-xs">{adminStrings.adScheduleStartDate}</Label>
		<DateTimePicker mode="date" bind:value={schedule.startsAt} />
	</div>
	<div class="space-y-1">
		<Label class="text-xs">{adminStrings.adScheduleEndDate}</Label>
		<DateTimePicker mode="date" bind:value={schedule.endsAt} />
	</div>
	<div class="space-y-1">
		<Label class="text-xs">{adminStrings.adScheduleStartTime}</Label>
		<DateTimePicker mode="time" disallowPast={false} bind:value={schedule.startTime} />
	</div>
	<div class="space-y-1">
		<Label class="text-xs">{adminStrings.adScheduleEndTime}</Label>
		<DateTimePicker mode="time" disallowPast={false} bind:value={schedule.endTime} />
	</div>
</div>
