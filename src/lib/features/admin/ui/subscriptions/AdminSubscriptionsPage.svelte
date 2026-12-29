<script lang="ts">
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import type { AdminSubscriptionsPageData } from '$lib/server/admin-subscriptions-page';
	import {
		AdminSubscriptionsSourcesCard,
		SubscriptionNewUserGrantCard,
		SubscriptionPriceCard
	} from './subscription-parts';

	let { data }: { data: AdminSubscriptionsPageData } = $props();
</script>

<svelte:head><title>{adminTitle(adminStrings.navSubscriptions)}</title></svelte:head>

<div class="space-y-6">
	<PageHeader title={adminStrings.navSubscriptions} />

	<SubscriptionPriceCard price={data.price} />

	<SubscriptionNewUserGrantCard enabled={data.newUserGrant.enabled} days={data.newUserGrant.days} />

	<AdminSubscriptionsSourcesCard />
</div>
