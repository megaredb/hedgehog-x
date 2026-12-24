<script lang="ts">
	import { browser } from '$app/environment';
	import { adminStrings } from '$lib/shared/constants';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import { broadcastTimeZoneLabel } from './broadcast-form';

	let {
		value = $bindable(''),
		disallowPast = false,
		required = true
	}: { value?: string; disallowPast?: boolean; required?: boolean } = $props();

	const timeZoneLabel = $derived(broadcastTimeZoneLabel(value, browser));
	const label = $derived(
		timeZoneLabel
			? `${adminStrings.broadcastsStartLabel} (${timeZoneLabel})`
			: adminStrings.broadcastsStartLabel
	);
</script>

<DateTimePicker name="scheduledStartAt" {label} bind:value {disallowPast} {required} />
