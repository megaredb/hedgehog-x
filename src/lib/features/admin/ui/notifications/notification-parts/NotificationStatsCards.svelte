<script lang="ts">
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { notificationStatCards, type NotificationAdminCounts } from './notifications';

	let { counts }: { counts: NotificationAdminCounts } = $props();

	const cards = $derived(notificationStatCards(counts));
</script>

<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
	{#each cards as card (card.label)}
		<Card>
			<CardContent class="p-3">
				<p class="text-[11px] text-muted-foreground">{card.label}</p>
				<p class="mt-1 text-xl font-bold">{card.value}</p>
			</CardContent>
		</Card>
	{/each}
</div>
