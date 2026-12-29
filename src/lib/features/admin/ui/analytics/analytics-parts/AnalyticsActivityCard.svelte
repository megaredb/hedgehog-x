<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { formatStatNumber } from '$lib/shared/lib/utils';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { BarChart3 } from '@lucide/svelte';
	import {
		buildChartRows,
		chartActivityWord,
		chartBarHeight,
		chartDayAriaLabel,
		chartPeakValue,
		chartUnitLabel,
		pickActiveChartDay,
		useMinuteChart,
		type AnalyticsDailyPoint
	} from './analytics-view';

	let {
		dailyBreakdown,
		totalSeconds
	}: { dailyBreakdown: readonly AnalyticsDailyPoint[]; totalSeconds: number } = $props();

	let hoveredDayDate = $state<string | null>(null);

	const useMinutes = $derived(useMinuteChart(totalSeconds));
	const chartUnit = $derived(chartUnitLabel(useMinutes));
	const chartRows = $derived(buildChartRows(dailyBreakdown, useMinutes));
	const maxDailyValue = $derived(chartPeakValue(chartRows, useMinutes));
	const activeDay = $derived(pickActiveChartDay(chartRows, hoveredDayDate));
</script>

<Card class="border-border/50">
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-base">
			<BarChart3 class="h-4 w-4 text-primary" />
			{adminStrings.analyticsDailyActivityTitle}
		</CardTitle>
		<CardDescription>
			{adminStrings.analyticsDailyActivityPrefix}{chartActivityWord(
				useMinutes
			)}{adminStrings.analyticsDailyActivitySuffix}
		</CardDescription>
	</CardHeader>
	<CardContent>
		{#if dailyBreakdown.length === 0}
			<div class="flex flex-col items-center justify-center py-12 text-center">
				<div class="rounded-full bg-muted/50 p-4 text-muted-foreground">
					<BarChart3 class="h-8 w-8" />
				</div>
				<p class="mt-3 text-sm font-medium">{adminStrings.analyticsNoStatsYet}</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{adminStrings.analyticsNoStatsHint}
				</p>
			</div>
		{:else}
			<div class="space-y-3">
				{#if activeDay}
					<div
						class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-xs"
					>
						<span class="font-mono font-semibold text-foreground">{activeDay.date}</span>
						<div class="flex items-center gap-3 text-muted-foreground">
							<span>
								{adminStrings.analyticsListenedPrefix}<strong class="text-foreground"
									>{formatStatNumber(activeDay.value)} {chartUnit}</strong
								>
							</span>
							<span>
								{adminStrings.analyticsSessionsPrefix}<strong class="text-foreground"
									>{activeDay.sessionsCount}</strong
								>
							</span>
						</div>
					</div>
				{/if}
				<div class="flex h-48 items-end gap-1 overflow-x-auto pt-2 pb-2 sm:gap-1.5">
					{#each chartRows as day (day.date)}
						{@const heightPercent = chartBarHeight(day.value, maxDailyValue)}
						{@const isSelected = activeDay?.date === day.date}
						<button
							type="button"
							class="group flex h-full min-w-5 flex-1 flex-col items-center justify-end rounded-t-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
							aria-label={chartDayAriaLabel(day, chartUnit)}
							onmouseenter={() => (hoveredDayDate = day.date)}
							onfocus={() => (hoveredDayDate = day.date)}
							onclick={() => (hoveredDayDate = day.date)}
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
									<div
										class="h-0.5 w-full rounded-full transition-colors {isSelected
											? 'bg-primary/60'
											: 'bg-border/70 group-hover:bg-muted-foreground/50'}"
									></div>
								{/if}
							</div>

							<!-- Date label -->
							<span
								class="mt-2 truncate text-[10px] {isSelected
									? 'font-semibold text-foreground'
									: 'text-muted-foreground'}"
							>
								{day.date.slice(5)}
							</span>
						</button>
					{/each}
				</div>
				<div
					class="flex justify-between border-t border-border/40 pt-2 text-xs text-muted-foreground"
				>
					<span>0 {chartUnit}</span>
					<span
						>{adminStrings.analyticsChart30DaysPeakPrefix}{formatStatNumber(maxDailyValue)}
						{chartUnit}{adminStrings.analyticsChartPerDaySuffix}</span
					>
				</div>
			</div>
		{/if}
	</CardContent>
</Card>
