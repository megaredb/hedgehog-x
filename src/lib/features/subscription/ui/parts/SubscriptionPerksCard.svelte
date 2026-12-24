<script lang="ts">
	import { Crown } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { strings } from '$lib/shared/constants';
	import SubscriptionPerkGrid from './SubscriptionPerkGrid.svelte';
	import type { SubscriptionAccountView, SubscriptionSummaryView } from './subscriptionView';

	interface Props {
		summary: SubscriptionSummaryView;
		telegram?: SubscriptionAccountView | null;
		discord?: SubscriptionAccountView | null;
	}

	let { summary, telegram = null, discord = null }: Props = $props();

	const badges = $derived({
		telegram: summary.telegramActive
			? strings.subscription.statusConnected
			: telegram
				? strings.subscription.statusChecking
				: strings.subscription.statusNotLinked,
		discord: summary.discordActive
			? strings.subscription.statusConnected
			: discord
				? strings.subscription.statusChecking
				: strings.subscription.statusNotLinked,
		badge: strings.subscription.badgeTag,
		broadcasts: strings.subscription.broadcastsTag,
		bookmarks: strings.subscription.bookmarksTag
	});
</script>

<Card class="overflow-hidden border-border/60 pt-0">
	<CardHeader class="flex flex-row items-center gap-4 border-b border-border/50 p-5 sm:p-6">
		<div
			class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
		>
			<Crown class="h-5 w-5" />
		</div>
		<div class="min-w-0 flex-1">
			<div class="flex flex-wrap items-center gap-2">
				<CardTitle class="text-base">{strings.subscription.whatSubGivesTitle}</CardTitle>
				<Badge variant="outline" class="text-xs">{strings.subscription.premiumBadge}</Badge>
			</div>
			<p class="mt-1 text-xs text-muted-foreground">
				{strings.subscription.whatSubGivesDesc}
			</p>
		</div>
	</CardHeader>
	<CardContent class="flex flex-row flex-wrap gap-3 pt-4">
		<SubscriptionPerkGrid {badges} interactive />
	</CardContent>
</Card>
