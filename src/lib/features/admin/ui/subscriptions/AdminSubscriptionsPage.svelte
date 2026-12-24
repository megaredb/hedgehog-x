<script lang="ts">
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import type { AdminSubscriptionsPageData } from '$lib/server/admin-subscriptions-page';
	import {
		AdminSubscriptionsHeader,
		AdminSubscriptionsSourcesCard,
		SubscriptionNewUserGrantCard,
		SubscriptionPriceCard
	} from './subscription-parts';

	let { data }: { data: AdminSubscriptionsPageData } = $props();
</script>

<svelte:head><title>{adminTitle(adminStrings.navSubscriptions)}</title></svelte:head>

<div class="space-y-6">
	<AdminSubscriptionsHeader />

	<SubscriptionPriceCard price={data.price} />

	<SubscriptionNewUserGrantCard enabled={data.newUserGrant.enabled} days={data.newUserGrant.days} />

	<AdminSubscriptionsSourcesCard />
</div>
