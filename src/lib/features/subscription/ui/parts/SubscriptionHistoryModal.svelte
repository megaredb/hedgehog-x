<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { ListFilterBar } from '$lib/shared/ui/common';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import SubscriptionEventRow from './SubscriptionEventRow.svelte';
	import {
		HISTORY_SORT_OPTIONS,
		HISTORY_SOURCE_OPTIONS,
		filterHistoryEvents,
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

	const filteredHistory = $derived(filterHistoryEvents(events, { query, sort, period, source }));
</script>

<BaseModal
	bind:open
	title={strings.subscription.allHistoryModalTitle}
	description={strings.subscription.allHistoryModalDesc}
	widthClass="sm:max-w-2xl"
>
	<div class="space-y-4">
		<ListFilterBar
			bind:search={query}
			bind:period
			bind:source
			bind:sort
			searchPlaceholder={strings.subscription.historySearchPlaceholder}
			sourceOptions={HISTORY_SOURCE_OPTIONS}
			sortOptions={HISTORY_SORT_OPTIONS}
			resultCount={filteredHistory.length}
			totalCount={events.length}
		/>
		<div class="max-h-[55vh] space-y-1 overflow-y-auto overscroll-contain">
			{#each filteredHistory as event (event.id)}
				<SubscriptionEventRow {event} variant="history" />
			{:else}
				<p class="p-6 text-center text-sm text-muted-foreground">{strings.common.notFound}</p>
			{/each}
		</div>
	</div>
	{#snippet footer()}
		<Button variant="outline" onclick={() => (open = false)}>{strings.common.close}</Button>
	{/snippet}
</BaseModal>
