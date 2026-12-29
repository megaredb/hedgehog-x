<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Activity, BarChart3, CalendarClock, CheckCircle2, MessageCircle } from '@lucide/svelte';
	import type { BroadcastStats } from './admin-broadcasts';

	let { stats }: { stats: BroadcastStats } = $props();
</script>

<section
	class="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-border/60 bg-card px-3 py-2 text-xs"
	aria-label="Статистика трансляций"
>
	<span class="inline-flex items-center gap-1.5" title={adminStrings.broadcastsStatLive}>
		<Activity class="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
		<span class="text-sm font-bold tabular-nums">{stats.live}</span>
		<span class="sr-only">{adminStrings.broadcastsStatLive}</span>
	</span>
	<span class="inline-flex items-center gap-1.5" title={adminStrings.broadcastsStatScheduled}>
		<CalendarClock class="h-3.5 w-3.5 text-info-500" aria-hidden="true" />
		<span class="text-sm font-bold tabular-nums">{stats.scheduled}</span>
		<span class="sr-only">{adminStrings.broadcastsStatScheduled}</span>
	</span>
	<span class="inline-flex items-center gap-1.5" title={adminStrings.broadcastsStatEnded}>
		<CheckCircle2 class="h-3.5 w-3.5 text-success-500" aria-hidden="true" />
		<span class="text-sm font-bold tabular-nums">{stats.ended}</span>
		<span class="sr-only">{adminStrings.broadcastsStatEnded}</span>
	</span>
	<span class="inline-flex items-center gap-1.5" title={adminStrings.broadcastsStatViewersViews}>
		<BarChart3 class="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
		<span class="text-sm font-bold tabular-nums">{stats.uniqueViewers} / {stats.views}</span>
		<span class="sr-only">{adminStrings.broadcastsStatViewersViews}</span>
	</span>
	<span class="inline-flex items-center gap-1.5" title={adminStrings.broadcastsMessageForms[0]}>
		<MessageCircle class="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
		<span class="text-sm font-bold tabular-nums">{stats.messages}</span>
		<span class="sr-only">{adminStrings.broadcastsMessageForms[0]}</span>
	</span>
</section>
