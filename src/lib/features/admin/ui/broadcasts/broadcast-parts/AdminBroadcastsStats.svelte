<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Activity, BarChart3, CalendarClock, CheckCircle2 } from '@lucide/svelte';
	import type { BroadcastStats } from './admin-broadcasts';

	let { stats }: { stats: BroadcastStats } = $props();
</script>

<section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
	<Card class="border-red-500/20 bg-red-500/[0.03]">
		<CardContent class="flex items-center gap-3 p-4">
			<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
				<Activity class="h-4 w-4" />
			</span>
			<div>
				<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
					{adminStrings.broadcastsStatLive}
				</p>
				<p class="text-xl font-bold">{stats.live}</p>
			</div>
		</CardContent>
	</Card>
	<Card>
		<CardContent class="flex items-center gap-3 p-4">
			<span
				class="flex h-9 w-9 items-center justify-center rounded-xl bg-info-500/10 text-info-500"
			>
				<CalendarClock class="h-4 w-4" />
			</span>
			<div>
				<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
					{adminStrings.broadcastsStatScheduled}
				</p>
				<p class="text-xl font-bold">{stats.scheduled}</p>
			</div>
		</CardContent>
	</Card>
	<Card>
		<CardContent class="flex items-center gap-3 p-4">
			<span
				class="flex h-9 w-9 items-center justify-center rounded-xl bg-success-500/10 text-success-500"
			>
				<CheckCircle2 class="h-4 w-4" />
			</span>
			<div>
				<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
					{adminStrings.broadcastsStatEnded}
				</p>
				<p class="text-xl font-bold">{stats.ended}</p>
			</div>
		</CardContent>
	</Card>
	<Card>
		<CardContent class="flex items-center gap-3 p-4">
			<span
				class="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500"
			>
				<BarChart3 class="h-4 w-4" />
			</span>
			<div>
				<p class="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
					{adminStrings.broadcastsStatViewersViews}
				</p>
				<p class="text-xl font-bold">{stats.uniqueViewers} / {stats.views}</p>
				<p class="text-[10px] text-muted-foreground">
					{stats.messages}
					{pluralRu(stats.messages, ...adminStrings.broadcastsMessageForms)}
				</p>
			</div>
		</CardContent>
	</Card>
</section>
