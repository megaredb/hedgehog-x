<script lang="ts">
	import { resolve } from '$app/paths';
	import type { NotificationKind } from '$lib/entities/notification';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Search } from '@lucide/svelte';
	import type { NotificationCampaignSort } from '$lib/server/notifications';
	import { CAMPAIGN_SORT_OPTIONS, campaignKindFilters } from './notifications';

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
			<label class="relative block">
				<span class="sr-only">Поиск по рассылкам</span>
				<Search
					class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					name="q"
					type="search"
					bind:value={searchQuery}
					maxlength="120"
					placeholder="Заголовок, текст или ключ рассылки…"
					class="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm"
				/>
			</label>
			<select
				name="kind"
				aria-label="Тип рассылки"
				bind:value={kind}
				class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
			>
				{#each kindFilters as option (option.value)}
					<option value={option.value}>{option.label}</option>
				{/each}
			</select>
			<select
				name="sort"
				aria-label="Сортировка рассылок"
				bind:value={sort}
				class="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
			>
				{#each CAMPAIGN_SORT_OPTIONS as option (option.value)}
					<option value={option.value}>{option.label}</option>
				{/each}
			</select>
			<Button type="submit" class="gap-2"><Search class="h-4 w-4" /> Найти</Button>
		</form>
	</CardContent>
</Card>
