<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Badge } from '$lib/shared/ui/badge';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { strings } from '$lib/shared/constants';
	import SubscriptionEventRow from './SubscriptionEventRow.svelte';
	import type { SubscriptionEventView } from './subscriptionView';

	interface Props {
		/** Donation events only (the page filters data.events by type). */
		events: readonly SubscriptionEventView[];
		totalRub: number;
		onOpenAll?: () => void;
	}

	let { events, totalRub, onOpenAll = () => {} }: Props = $props();

	const recentDonations = $derived(events.slice(0, 10));
</script>

<Card class="border-border/60">
	<CardHeader class="flex flex-row items-center justify-between pb-3">
		<CardTitle class="text-base">{strings.subscription.donationsCardTitle}</CardTitle>
		<div class="flex items-center gap-2">
			<Badge variant="outline">{totalRub.toLocaleString('ru-RU')} ₽</Badge>
			<Button variant="ghost" size="sm" onclick={onOpenAll}>{strings.subscription.allBtn}</Button>
		</div>
	</CardHeader>
	<CardContent>
		{#if events.length === 0}
			<div class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
				{strings.subscription.donationsEmpty}
			</div>
		{:else}
			<div class="space-y-1">
				{#each recentDonations as event (event.id)}
					<SubscriptionEventRow {event} variant="donation" showDetails />
				{/each}
			</div>
			<p class="mt-2 text-xs text-muted-foreground">
				{strings.subscription.donationPriceFootnote}
			</p>
		{/if}
	</CardContent>
</Card>
