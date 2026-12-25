<script lang="ts">
	import { tick } from 'svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { FilterSelect, SortSelect } from '$lib/shared/ui/select-field';
	import { Switch } from '$lib/shared/ui/switch';
	import { Tabs } from '$lib/shared/ui/tabs';
	import {
		AlarmClock,
		Ban,
		Infinity as InfinityIcon,
		Search,
		UserCheck,
		UserRound,
		Users
	} from '@lucide/svelte';
	import {
		parseSubscriptionFilter,
		providerOptions,
		ROLE_LABELS,
		SORT_LABELS,
		subscriptionTabs,
		useProviderTabs,
		type SubscriptionCounts,
		type SubscriptionFilter,
		type UsersFilters
	} from './users-page';

	let {
		filters,
		providers,
		selectedUserId,
		counts,
		baseCount,
		onSubmit,
		onSubscriptionFilter,
		onOnlineFilter
	}: {
		filters: UsersFilters;
		providers: string[];
		selectedUserId: string | null;
		counts: SubscriptionCounts;
		baseCount: number;
		onSubmit: (form: HTMLFormElement) => void;
		onSubscriptionFilter: (value: SubscriptionFilter) => void;
		onOnlineFilter: (checked: boolean) => void;
	} = $props();

	const options = $derived(providerOptions(providers));
	const providerTabs = $derived(useProviderTabs(options));
	const tabs = $derived(
		subscriptionTabs(counts, baseCount).map((tab) => ({
			...tab,
			label: tab.value === 'none' ? 'Нет' : tab.label,
			icon: {
				all: Users,
				active: UserCheck,
				expiring: AlarmClock,
				lifetime: InfinityIcon,
				none: UserRound,
				blocked: Ban
			}[tab.value]
		}))
	);
	const activeSubscription = $derived(parseSubscriptionFilter(filters.subscription));
	let formEl = $state<HTMLFormElement | null>(null);

	const roleOptions = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));
	const sortOptions = Object.entries(SORT_LABELS).map(([value, label]) => ({ value, label }));

	function submitFilters(event: Event) {
		const target = event.currentTarget as HTMLInputElement | HTMLSelectElement;
		target.form?.requestSubmit();
	}

	function submitFiltersFromSelect() {
		// Wait for the bits-ui hidden input to receive the new value before submitting.
		void tick().then(() => formEl?.requestSubmit());
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		onSubmit(event.currentTarget as HTMLFormElement);
	}
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<Search class="h-4 w-4 text-primary" />
			{adminStrings.usersSearchFiltersTitle}
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3">
		<form
			bind:this={formEl}
			method="GET"
			onsubmit={submit}
			class="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_150px_170px_180px_auto_auto]"
		>
			<input type="hidden" name="subscription" value={activeSubscription} />
			{#if filters.online}
				<input type="hidden" name="online" value="1" />
			{/if}
			{#if selectedUserId}
				<input type="hidden" name="user" value={selectedUserId} />
			{/if}
			<div class="relative">
				<Search
					class="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground"
				/>
				<Input
					id="user-search"
					name="q"
					value={filters.q}
					placeholder={adminStrings.usersSearchPlaceholder}
					aria-label={adminStrings.usersSearchAria}
					class="pl-8 text-sm"
				/>
			</div>

			<FilterSelect
				width="full"
				ariaLabel={adminStrings.usersRoleFilterAria}
				name="role"
				value={filters.role}
				options={roleOptions}
				onValueChange={(value) => {
					if (value !== filters.role) submitFiltersFromSelect();
				}}
			/>

			{#if providerTabs}
				<div
					class="flex items-center gap-1 rounded-md border border-input bg-muted/40 p-0.5"
					role="radiogroup"
					aria-label={adminStrings.usersProviderFilterAria}
				>
					{#each options as option (option.value)}
						<label
							class="cursor-pointer rounded px-2 py-1 text-xs font-medium text-muted-foreground transition has-checked:bg-background has-checked:text-foreground has-checked:shadow-xs"
						>
							<input
								type="radio"
								name="provider"
								value={option.value}
								checked={filters.provider === option.value}
								class="sr-only"
								onchange={submitFilters}
							/>
							{option.label}
						</label>
					{/each}
				</div>
			{:else}
				<FilterSelect
					width="full"
					ariaLabel={adminStrings.usersProviderFilterSelectAria}
					name="provider"
					value={filters.provider}
					{options}
					onValueChange={(value) => {
						if (value !== filters.provider) submitFiltersFromSelect();
					}}
				/>
			{/if}

			<SortSelect
				width="full"
				ariaLabel={adminStrings.usersSortAria}
				name="sort"
				value={filters.sort}
				options={sortOptions}
				onValueChange={(value) => {
					if (value !== filters.sort) submitFiltersFromSelect();
				}}
			/>

			<Button type="submit" size="sm">{adminStrings.usersFindBtn}</Button>
			<Button href={resolve('/admin/users')} variant="ghost" size="sm"
				>{adminStrings.usersResetBtn}</Button
			>
		</form>

		<div class="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2">
			<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
				>{adminStrings.usersSubFilterLabel}</span
			>
			<Tabs
				items={tabs}
				value={activeSubscription}
				onValueChange={onSubscriptionFilter}
				ariaLabel={adminStrings.usersSubFilterLabel}
			/>
			<div class="ml-auto flex items-center gap-2">
				<span class="text-xs font-medium text-muted-foreground">{adminStrings.usersOnlineOnly}</span
				>
				<Switch
					checked={filters.online}
					onCheckedChange={(checked) => onOnlineFilter(checked)}
					aria-label={adminStrings.usersOnlineOnlyAria}
				/>
			</div>
		</div>
	</CardContent>
</Card>
