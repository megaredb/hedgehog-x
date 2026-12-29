<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { ListFilterBar } from '$lib/shared/ui/common';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import SubscriptionEventRow from './SubscriptionEventRow.svelte';
	import {
		DONATION_SORT_OPTIONS,
		DONATION_SOURCE_OPTIONS,
		filterDonationEvents,
		type SubscriptionEventView
	} from './subscriptionView';

	interface Props {
		open?: boolean;
		events: readonly SubscriptionEventView[];
	}

	let { open = $bindable(false), events }: Props = $props();

	let query = $state('');
	let sort = $state('new');
	let period = $state('all');
	let source = $state('all');

	const totalDonations = $derived(events.filter((event) => event.type === 'donation').length);
	const filteredDonations = $derived(filterDonationEvents(events, { query, sort, period, source }));
</script>

<BaseModal
	bind:open
	title={strings.subscription.allDonationsModalTitle}
	description={strings.subscription.allDonationsModalDesc}
	widthClass="sm:max-w-2xl"
>
	<div class="space-y-4">
		<ListFilterBar
			bind:search={query}
			bind:period
			bind:source
			bind:sort
			searchPlaceholder={strings.subscription.donationsSearchPlaceholder}
			sourceOptions={DONATION_SOURCE_OPTIONS}
			sortOptions={DONATION_SORT_OPTIONS}
			resultCount={filteredDonations.length}
			totalCount={totalDonations}
		/>
		<div class="max-h-[55vh] space-y-1 overflow-y-auto overscroll-contain">
			{#each filteredDonations as event (event.id)}
				<SubscriptionEventRow {event} variant="donation" />
			{:else}
				<p class="p-6 text-center text-sm text-muted-foreground">{strings.common.notFound}</p>
			{/each}
		</div>
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (open = false)}>{strings.common.close}</Button>
	{/snippet}
</BaseModal>
