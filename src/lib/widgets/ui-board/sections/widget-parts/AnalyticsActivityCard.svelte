<script lang="ts">
	import { BarChart3 } from '@lucide/svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { adminStrings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/plural';
	import { formatStatNumber } from '$lib/shared/lib/utils';

	/** График «Динамика активности по дням» из AdminAnalyticsPage (демо-данные). */
	type ActivityState = 'loading' | 'data' | 'empty';

	let { state = 'data' }: { state?: ActivityState } = $props();

	const VALUES = [
		2.4, 3.1, 4.8, 5.2, 4.1, 3.6, 2.9, 1.8, 3.4, 4.2, 5.6, 6.1, 4.9, 3.8, 2.2, 4.4, 5.8, 7.2, 6.4,
		5.1, 3.9, 8.6, 9.4, 7.1, 5.5, 4.3, 6.8, 7.9, 6.2, 5.7
	];
	const LOADING_HEIGHTS = [
		22, 30, 48, 54, 40, 36, 28, 16, 33, 42, 57, 62, 49, 38, 22, 44, 58, 72, 64, 51, 38, 86, 95, 71,
		55, 42, 68, 80, 61, 56
	];
	const pad = (value: number) => String(value).padStart(2, '0');
	const CHART_ROWS = VALUES.map((value, index) => {
		const date = new Date(Date.UTC(2026, 10, 25 + index));
		return {
			date: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
			value,
			sessionsCount: Math.max(1, Math.round(value * 1.8))
		};
	});
	const ACTIVE_INDEX = 22;
	const activeDay = CHART_ROWS[ACTIVE_INDEX];
	const maxDailyValue = Math.max(...VALUES);
	const unit = 'ч';
</script>

<div class="activity-case" data-activity-state={state} inert>
	<Card class="border-border/50" aria-busy={state === 'loading'}>
		<CardHeader>
			{#if state === 'loading'}
				<Skeleton class="h-5 w-56" />
				<Skeleton class="mt-1 h-4 w-72 max-w-full" />
			{:else}
				<CardTitle class="flex items-center gap-2 text-base">
					<BarChart3 class="h-4 w-4 text-primary" aria-hidden="true" />
					{adminStrings.analyticsDailyActivityTitle}
				</CardTitle>
				<CardDescription>
					{adminStrings.analyticsDailyActivityPrefix}{adminStrings.analyticsDailyActivityHours}{adminStrings.analyticsDailyActivitySuffix}
				</CardDescription>
			{/if}
		</CardHeader>
		<CardContent>
			{#if state === 'loading'}
				<div class="space-y-3">
					<div
						class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2"
					>
						<Skeleton class="h-4 w-24" />
						<div class="flex items-center gap-3">
							<Skeleton class="h-4 w-24" />
							<Skeleton class="h-4 w-16" />
						</div>
					</div>
					<div class="flex h-48 items-end gap-1 overflow-hidden pt-2 pb-2 sm:gap-1.5">
						{#each LOADING_HEIGHTS as height, barIndex (barIndex)}
							<Skeleton class="w-full flex-1 rounded-t-md" style="height: {height}%" />
						{/each}
					</div>
					<div class="flex justify-between border-t border-border/40 pt-2">
						<Skeleton class="h-3 w-10" />
						<Skeleton class="h-3 w-44" />
					</div>
				</div>
			{:else if state === 'empty'}
				<div class="flex flex-col items-center justify-center py-12 text-center">
					<div class="rounded-full bg-muted/50 p-4 text-muted-foreground">
						<BarChart3 class="h-8 w-8" aria-hidden="true" />
					</div>
					<p class="mt-3 text-sm font-medium">{adminStrings.analyticsNoStatsYet}</p>
					<p class="mt-1 text-xs text-muted-foreground">{adminStrings.analyticsNoStatsHint}</p>
				</div>
			{:else}
				<div class="space-y-3">
					<div
						class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-xs"
					>
						<span class="font-mono font-semibold text-foreground">{activeDay.date}</span>
						<div class="flex items-center gap-3 text-muted-foreground">
							<span>
								{adminStrings.analyticsListenedPrefix}<strong class="text-foreground"
									>{formatStatNumber(activeDay.value)} {unit}</strong
								>
							</span>
							<span>
								{adminStrings.analyticsSessionsPrefix}<strong class="text-foreground"
									>{activeDay.sessionsCount}</strong
								>
							</span>
						</div>
					</div>
					<div class="flex h-48 items-end gap-1 overflow-x-auto pt-2 pb-2 sm:gap-1.5">
						{#each CHART_ROWS as day, index (day.date)}
							{@const heightPercent =
								day.value > 0 ? Math.max(4, Math.round((day.value / maxDailyValue) * 100)) : 0}
							{@const isSelected = index === ACTIVE_INDEX}
							<div
								class="group flex h-full min-w-5 flex-1 flex-col items-center justify-end rounded-t-sm"
								role="img"
								aria-label={`${day.date}: ${formatStatNumber(day.value)} ${unit}, ${day.sessionsCount} ${pluralRu(day.sessionsCount, ...adminStrings.analyticsSessionForms)}`}
							>
								<div class="flex w-full flex-1 items-end">
									{#if day.value > 0}
										<div
											class="w-full rounded-t-md transition-all {isSelected
												? 'bg-primary'
												: 'bg-primary/70 group-hover:bg-primary'}"
											style="height: {heightPercent}%;"
										></div>
									{:else}
										<div class="h-0.5 w-full rounded-full bg-border/70"></div>
									{/if}
								</div>
								<span
									class="mt-2 truncate text-[10px] {isSelected
										? 'font-semibold text-foreground'
										: 'text-muted-foreground'}"
								>
									{day.date.slice(5)}
								</span>
							</div>
						{/each}
					</div>
					<div
						class="flex justify-between border-t border-border/40 pt-2 text-xs text-muted-foreground"
					>
						<span>0 {unit}</span>
						<span>
							{adminStrings.analyticsChart30DaysPeakPrefix}{formatStatNumber(maxDailyValue)}
							{unit}{adminStrings.analyticsChartPerDaySuffix}
						</span>
					</div>
				</div>
			{/if}
		</CardContent>
	</Card>
</div>

<style>
	.activity-case {
		width: 100%;
	}
</style>
