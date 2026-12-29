<script lang="ts">
	import { Switch } from '$lib/shared/ui/switch';
	import type { AdSchedule } from '$lib/entities/ad';
	import { adminStrings } from '$lib/shared/constants';
	import { AdScheduleFields, AdScheduleWeekdays } from './ad-schedule-parts';

	interface Props {
		schedule: AdSchedule;
		label?: string;
	}

	let { schedule = $bindable(), label = adminStrings.adScheduleDefaultLabel }: Props = $props();
</script>

<div class="space-y-3 rounded-xl border bg-muted/20 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<p class="text-xs font-semibold">{label}</p>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.adScheduleTimezoneHint}
			</p>
		</div>
		<label class="flex items-center gap-2 text-xs text-muted-foreground">
			{adminStrings.adScheduleEnabledLabel}
			<Switch
				bind:checked={schedule.enabled}
				aria-label={`${label}${adminStrings.adScheduleEnableAriaSuffix}`}
			/>
		</label>
	</div>

	{#if schedule.enabled}
		<AdScheduleFields bind:schedule />
		<AdScheduleWeekdays bind:days={schedule.days} />

		<p class="text-[11px] text-muted-foreground">
			{adminStrings.adScheduleEmptyHint}
		</p>
	{/if}
</div>
