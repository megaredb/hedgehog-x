<script lang="ts">
	import type { Component } from 'svelte';
	import { Activity, Clock, Headphones, Heart, Users, Wallet } from '@lucide/svelte';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import {
		buildSummaryCards,
		type AnalyticsRevenue,
		type AnalyticsSummary,
		type AnalyticsSummaryCardKey
	} from './analytics-view';

	const ICONS: Record<AnalyticsSummaryCardKey, Component> = {
		totalTime: Clock,
		sessions: Headphones,
		listeners: Users,
		avgSession: Activity,
		likes: Heart,
		revenue: Wallet
	};

	const COLORS: Record<AnalyticsSummaryCardKey, string> = {
		totalTime: 'text-blue-500',
		sessions: 'text-success-500',
		listeners: 'text-purple-500',
		avgSession: 'text-warning-500',
		likes: 'text-rose-500',
		revenue: 'text-success-500'
	};

	let { summary, revenue }: { summary: AnalyticsSummary; revenue: AnalyticsRevenue } = $props();

	const cards = $derived(buildSummaryCards(summary, revenue));
</script>

<div class="grid grid-cols-2 gap-4 lg:grid-cols-6">
	{#each cards as item (item.key)}
		{@const Icon = ICONS[item.key]}
		<Card class="border-border/50">
			<CardContent class="p-4 sm:p-5">
				<div class="flex items-center justify-between">
					<p class="text-xs font-medium text-muted-foreground">{item.label}</p>
					<div class="rounded-xl bg-muted/60 p-2 {COLORS[item.key]}">
						<Icon class="h-4 w-4" />
					</div>
				</div>
				<p class="mt-2 text-2xl font-bold tracking-tight">{item.value}</p>
				<p class="mt-1 text-xs text-muted-foreground">{item.subtext}</p>
			</CardContent>
		</Card>
	{/each}
</div>
