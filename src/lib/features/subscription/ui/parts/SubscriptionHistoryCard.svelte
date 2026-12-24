<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { strings } from '$lib/shared/constants';
	import SubscriptionEventRow from './SubscriptionEventRow.svelte';
	import type { SubscriptionEventView } from './subscriptionView';

	interface Props {
		events: readonly SubscriptionEventView[];
		onOpenAll?: () => void;
	}

	let { events, onOpenAll = () => {} }: Props = $props();

	const recentHistory = $derived(events.slice(0, 10));
</script>

<Card class="border-border/60">
	<CardHeader class="flex flex-row items-center justify-between pb-3">
		<CardTitle class="text-base">{strings.subscription.historyCardTitle}</CardTitle>
		<Button variant="ghost" size="sm" onclick={onOpenAll}>{strings.subscription.allBtn}</Button>
	</CardHeader>
	<CardContent>
		{#if events.length === 0}
			<div class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
				{strings.subscription.historyEmpty}
			</div>
		{:else}
			<div class="space-y-1">
				{#each recentHistory as event (event.id)}
					<SubscriptionEventRow {event} variant="history" />
				{/each}
			</div>
		{/if}
	</CardContent>
</Card>
