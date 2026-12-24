<script lang="ts">
	import { untrack } from 'svelte';
	import type { NotificationKind } from '$lib/entities/notification';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { X } from '@lucide/svelte';
	import type {
		NotificationCampaignPage,
		NotificationCampaignSort
	} from '$lib/server/notifications';
	import {
		DEFAULT_CAMPAIGN_FILTERS,
		campaignFiltersActive,
		type CampaignFilterValues
	} from './notifications';
	import NotificationCampaignFilters from './NotificationCampaignFilters.svelte';
	import NotificationCampaignRow from './NotificationCampaignRow.svelte';

	let {
		campaigns,
		onApply
	}: {
		campaigns: NotificationCampaignPage;
		onApply: (values: CampaignFilterValues, page: number) => void;
	} = $props();

	let searchQuery = $state(untrack(() => campaigns.q));
	let kind = $state<NotificationKind | 'all'>(untrack(() => campaigns.kind));
	let sort = $state<NotificationCampaignSort>(untrack(() => campaigns.sort));

	$effect(() => {
		searchQuery = campaigns.q;
		kind = campaigns.kind;
		sort = campaigns.sort;
	});

	const filtersActive = $derived(campaignFiltersActive(campaigns));

	function submitCampaignFilters() {
		const values: CampaignFilterValues = { q: searchQuery.trim(), kind, sort };
		searchQuery = values.q;
		onApply(values, 1);
	}

	function resetCampaignFilters() {
		searchQuery = DEFAULT_CAMPAIGN_FILTERS.q;
		kind = DEFAULT_CAMPAIGN_FILTERS.kind;
		sort = DEFAULT_CAMPAIGN_FILTERS.sort;
		onApply({ ...DEFAULT_CAMPAIGN_FILTERS }, 1);
	}
</script>

<section class="space-y-3">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 class="text-lg font-semibold">Последние рассылки</h2>
			<p class="text-xs text-muted-foreground">
				Сгруппировано по запускам: одна рассылка — одна строка, даже если получателей много. При
				удалении уведомления удаляются сразу, а сообщения в Telegram — по возможности, если для них
				сохранён идентификатор.
			</p>
		</div>
		{#if filtersActive}
			<Button
				type="button"
				size="sm"
				variant="ghost"
				class="gap-1.5"
				onclick={resetCampaignFilters}
			>
				<X class="h-3.5 w-3.5" /> Сбросить фильтры
			</Button>
		{/if}
	</div>

	<NotificationCampaignFilters
		bind:searchQuery
		bind:kind
		bind:sort
		onSubmit={submitCampaignFilters}
	/>

	{#if campaigns.items.length === 0}
		<Card>
			<CardContent class="py-10 text-center text-sm text-muted-foreground">
				{#if filtersActive}
					Ничего не найдено. Измените запрос, тип или сортировку.
				{:else}
					Рассылок пока нет. Создайте первую выше или опубликуйте главу.
				{/if}
			</CardContent>
		</Card>
	{:else}
		<Card>
			<CardContent class="divide-y divide-border/50 p-0">
				{#each campaigns.items as campaign (campaign.dedupeKey)}
					<NotificationCampaignRow {campaign} />
				{/each}
			</CardContent>
		</Card>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<p class="text-xs text-muted-foreground">
				Показано {campaigns.items.length} из {campaigns.total} · страница {campaigns.page} из
				{campaigns.totalPages}
			</p>
			{#if campaigns.total > campaigns.pageSize}
				<PaginationBar
					totalItems={campaigns.total}
					page={campaigns.page}
					pageSize={campaigns.pageSize}
					showItemCount={false}
					onPageChange={(nextPage) => onApply({ q: searchQuery, kind, sort }, nextPage)}
				/>
			{/if}
		</div>
	{/if}
</section>
