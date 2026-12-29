<script lang="ts">
	import { resolve } from '$app/paths';
	import type { NotificationKind } from '$lib/entities/notification';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { FilterSelect, SortSelect } from '$lib/shared/ui/select-field';
	import { Search } from '$lib/shared/ui/search';
	import { Search as SearchIcon } from '@lucide/svelte';
	import type { NotificationCampaignSort } from '$lib/server/notifications';
	import {
		CAMPAIGN_SORT_OPTIONS,
		campaignKindFilters,
		parseCampaignKindFilter,
		parseCampaignSort
	} from './notifications';

	let {
		searchQuery = $bindable(''),
		kind = $bindable<NotificationKind | 'all'>('all'),
		sort = $bindable<NotificationCampaignSort>('newest'),
		onSubmit
	}: {
		searchQuery?: string;
		kind?: NotificationKind | 'all';
		sort?: NotificationCampaignSort;
		onSubmit: () => void;
	} = $props();

	const kindFilters = campaignKindFilters();
	const sortOptions = [...CAMPAIGN_SORT_OPTIONS];

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		onSubmit();
	}
</script>

<Card>
	<CardContent class="p-3 sm:p-4">
		<form
			method="GET"
			action={resolve('/admin/notifications')}
			onsubmit={handleSubmit}
			class="grid gap-2 md:grid-cols-[minmax(0,1fr)_180px_190px_auto]"
		>
			<Search
				name="q"
				bind:value={searchQuery}
				maxlength={120}
				placeholder="Заголовок, текст или ключ рассылки…"
				ariaLabel="Поиск по рассылкам"
			/>
			<FilterSelect
				width="full"
				name="kind"
				ariaLabel="Тип рассылки"
				value={kind}
				options={kindFilters}
				onValueChange={(value) => (kind = parseCampaignKindFilter(value))}
			/>
			<SortSelect
				width="full"
				name="sort"
				ariaLabel="Сортировка рассылок"
				value={sort}
				options={sortOptions}
				onValueChange={(value) => (sort = parseCampaignSort(value))}
			/>
			<Button type="submit" class="gap-2"><SearchIcon class="h-4 w-4" /> Найти</Button>
		</form>
	</CardContent>
</Card>
