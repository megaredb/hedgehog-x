<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { pageTitle, strings } from '$lib/shared/constants';
	import BalanceBillingTrigger from '$lib/features/subscription/ui/BalanceBillingTrigger.svelte';
	import {
		SubscriptionDonationsCard,
		SubscriptionDonationsModal,
		SubscriptionFeedback,
		SubscriptionGuestView,
		SubscriptionHistoryCard,
		SubscriptionHistoryModal,
		SubscriptionHowToGetCard,
		SubscriptionPerksCard,
		SubscriptionPriceNotices,
		SubscriptionSidebar,
		SubscriptionStatusCard
	} from '$lib/features/subscription/ui/parts';
	import type { SubscriptionActionData, SubscriptionPageData } from '$lib/server/subscription-page';

	type PageData = SubscriptionPageData;
	type ActionData = SubscriptionActionData;

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let donationsOpen = $state(false);
	let historyOpen = $state(false);

	const donationEvents = $derived(data.events.filter((event) => event.type === 'donation'));
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
	<meta name="description" content={strings.subscription.metaDescription} />
	<title
		>{pageTitle(
			data.isGuest ? strings.subscription.guestTitle : strings.subscription.myTitle
		)}</title
	>
</svelte:head>

<div class="layout-content space-y-6 py-6">
	{#if data.isGuest}
		<SubscriptionGuestView price={data.price} boostyBlogUrl={data.config.boostyBlogUrl} />
	{:else}
		<header>
			<h1 class="type-page-title">{strings.subscription.myTitle}</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				{strings.subscription.mySubtitle}
			</p>
		</header>

		<SubscriptionFeedback {form} />

		<SubscriptionPriceNotices notices={data.priceNotices} />

		<div data-guide="subscription-status">
			<SubscriptionStatusCard
				summary={data.summary}
				lastExpiresAt={data.lastExpiresAt}
				balanceRub={data.balanceRub}
				price={data.price}
				donations={data.donations}
				boostyBlogUrl={data.config.boostyBlogUrl}
			/>
		</div>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
			<div class="min-w-0 space-y-4">
				<SubscriptionPerksCard
					summary={data.summary}
					telegram={data.telegram}
					discord={data.discord}
				/>

				<SubscriptionHowToGetCard active={data.summary.active} price={data.price} />

				<SubscriptionDonationsCard
					events={donationEvents}
					totalRub={data.donations.totalRub}
					onOpenAll={() => (donationsOpen = true)}
				/>

				<SubscriptionHistoryCard events={data.events} onOpenAll={() => (historyOpen = true)} />
			</div>

			<aside class="min-w-0 space-y-4">
				<SubscriptionSidebar
					telegram={data.telegram}
					discord={data.discord}
					boostyBlogUrl={data.config.boostyBlogUrl}
				/>
			</aside>
		</div>

		<SubscriptionDonationsModal bind:open={donationsOpen} events={data.events} />
		<SubscriptionHistoryModal bind:open={historyOpen} events={data.events} />
	{/if}
</div>

<BalanceBillingTrigger enabled={!data.isGuest} />
