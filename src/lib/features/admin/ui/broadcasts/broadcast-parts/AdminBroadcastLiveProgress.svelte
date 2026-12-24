<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Progress } from '$lib/shared/ui/progress';
	import { broadcastLivePercent, formatBroadcastDuration } from './admin-broadcasts';

	let { elapsed, durationSeconds }: { elapsed: number; durationSeconds: number } = $props();

	const remaining = $derived(Math.max(0, durationSeconds - elapsed));
	const percent = $derived(broadcastLivePercent(elapsed, durationSeconds));
</script>

<div class="space-y-1.5 rounded-xl bg-red-500/[0.04] p-2.5">
	<div class="flex justify-between text-[10px] text-muted-foreground">
		<span>{formatBroadcastDuration(elapsed)}{adminStrings.broadcastsElapsedSuffix}</span>
		<span>{formatBroadcastDuration(remaining)}{adminStrings.broadcastsRemainingSuffix}</span>
	</div>
	<Progress
		value={percent}
		class="h-1.5 [&_[data-slot=progress-indicator]]:bg-red-500"
		aria-label={`Эфир пройден на ${Math.round(percent)}%`}
	/>
</div>
