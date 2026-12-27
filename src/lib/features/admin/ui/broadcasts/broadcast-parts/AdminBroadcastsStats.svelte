<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { Activity, BarChart3, CalendarClock, CheckCircle2 } from '@lucide/svelte';
	import type { BroadcastStats } from './admin-broadcasts';

	let { stats }: { stats: BroadcastStats } = $props();
</script>

<section
	class="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-2xl border border-border/60 bg-card px-4 py-2.5 text-xs"
	aria-label="Статистика трансляций"
>
	<span class="inline-flex items-center gap-1.5">
		<Activity class="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
		<span class="text-muted-foreground">{adminStrings.broadcastsStatLive}</span>
		<span class="text-sm font-bold tabular-nums">{stats.live}</span>
	</span>
	<span class="inline-flex items-center gap-1.5">
		<CalendarClock class="h-3.5 w-3.5 text-info-500" aria-hidden="true" />
		<span class="text-muted-foreground">{adminStrings.broadcastsStatScheduled}</span>
		<span class="text-sm font-bold tabular-nums">{stats.scheduled}</span>
	</span>
	<span class="inline-flex items-center gap-1.5">
		<CheckCircle2 class="h-3.5 w-3.5 text-success-500" aria-hidden="true" />
		<span class="text-muted-foreground">{adminStrings.broadcastsStatEnded}</span>
		<span class="text-sm font-bold tabular-nums">{stats.ended}</span>
	</span>
	<span class="inline-flex items-center gap-1.5">
		<BarChart3 class="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
		<span class="text-muted-foreground">{adminStrings.broadcastsStatViewersViews}</span>
		<span class="text-sm font-bold tabular-nums">{stats.uniqueViewers} / {stats.views}</span>
		<span class="text-muted-foreground">
			· {stats.messages}
			{pluralRu(stats.messages, ...adminStrings.broadcastsMessageForms)}
		</span>
	</span>
</section>
