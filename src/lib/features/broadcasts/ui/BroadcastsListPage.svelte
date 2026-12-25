<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { goto, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { BadgeCheck, Layers, Lock, Plus, UserRound, Users } from '@lucide/svelte';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import { Tabs } from '$lib/shared/ui/tabs';
	import { normalizeBroadcastSearch } from '$lib/entities/broadcast';
	import type { BroadcastsListPageData } from '$lib/server/broadcasts-list-page';
	import {
		broadcastListEmptyKind,
		broadcastListNotice,
		broadcastMatchesScope,
		countBroadcastsByScope,
		groupBroadcastsByKind,
		resolveBroadcastScope,
		type BroadcastScope,
		type BroadcastScopeOption
	} from './list-parts/broadcast-list';
	import BroadcastsListHero from './list-parts/BroadcastsListHero.svelte';
	import BroadcastsListSearch from './list-parts/BroadcastsListSearch.svelte';
	import BroadcastListSection from './list-parts/BroadcastListSection.svelte';
	import BroadcastsListEmpty from './list-parts/BroadcastsListEmpty.svelte';
	import BroadcastsSubscriptionPrompt from './list-parts/BroadcastsSubscriptionPrompt.svelte';

	let { data }: { data: BroadcastsListPageData } = $props();

	let showSubscriptionPrompt = $state(false);
	const hasQuery = $derived(Boolean(data.searchQuery));
	let scope = $derived.by<BroadcastScope>(() =>
		resolveBroadcastScope(page.url.searchParams.get('scope'), data.currentUserId)
	);
	const counts = $derived(countBroadcastsByScope(data.broadcasts, data.currentUserId));
	const scopedBroadcasts = $derived(
		data.broadcasts.filter((broadcast) =>
			broadcastMatchesScope(broadcast, scope, data.currentUserId)
		)
	);
	const groups = $derived(groupBroadcastsByKind(scopedBroadcasts));
	const scopeOptions = $derived<BroadcastScopeOption[]>([
		{ key: 'all', label: strings.broadcasts.scopeAll, count: counts.all },
		{ key: 'official', label: strings.broadcasts.scopeOfficial, count: counts.official },
		{ key: 'community', label: strings.broadcasts.scopeCommunity, count: counts.community },
		...(data.currentUserId
			? [{ key: 'mine' as const, label: strings.broadcasts.scopeMine, count: counts.mine }]
			: [])
	]);
	const scopeItems = $derived(
		scopeOptions.map(({ key, label, count }) => ({
			value: key,
			label,
			count,
			icon: { all: Layers, official: BadgeCheck, community: Users, mine: UserRound }[key]
		}))
	);
	const notice = $derived(
		broadcastListNotice(page.url.searchParams.get('created'), page.url.searchParams.get('updated'))
	);
	const emptyKind = $derived(broadcastListEmptyKind(hasQuery, scope));
	const showOwnerActions = $derived(scope === 'mine' && Boolean(data.currentUserId));

	function searchTargetUrl(value: string): string {
		const url = new URL(page.url);
		const normalized = normalizeBroadcastSearch(value);
		if (normalized) url.searchParams.set('q', normalized);
		else url.searchParams.delete('q');
		url.searchParams.delete('created');
		url.searchParams.delete('updated');
		return resolve('/broadcasts') + url.search + url.hash;
	}

	function submitSearch(value: string) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- target is built from resolve()
		void goto(searchTargetUrl(value), {
			noScroll: true,
			keepFocus: true
		});
	}

	function clearSearch() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- target is built from resolve()
		void goto(searchTargetUrl(''), { noScroll: true, keepFocus: true });
	}

	function setScope(next: BroadcastScope) {
		scope = next;
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('scope', next);
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		replaceState(url, page.state);
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.broadcasts.pageTitle)}</title>
	<meta name="description" content={strings.broadcasts.metaDescription} />
</svelte:head>

<div class="layout-content space-y-8 py-8 md:py-12">
	<BroadcastsListHero
		liveCount={groups.live.length}
		scheduledCount={groups.scheduled.length}
		replayCount={groups.replays.length}
	/>

	{#if data.isAuthenticated}
		{#if notice}
			<Alert variant="success">
				{notice === 'created' ? strings.broadcasts.createdNotice : strings.broadcasts.updatedNotice}
			</Alert>
		{/if}
		{#if page.form?.error}
			<Alert variant="error">{page.form.error}</Alert>
		{:else if page.form?.success}
			<Alert variant="success">
				{page.form.message ?? strings.subscription.doneFallback}
			</Alert>
		{/if}
	{/if}

	{#if showSubscriptionPrompt}
		<BroadcastsSubscriptionPrompt
			subscribeHref={resolve('/subscription')}
			onDismiss={() => (showSubscriptionPrompt = false)}
		/>
	{/if}

	<div class="flex flex-col gap-3">
		<Tabs
			items={scopeItems}
			value={scope}
			onValueChange={setScope}
			orientation="horizontal"
			ariaLabel={strings.broadcasts.scopeGroupAria}
		/>

		<div
			class="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto xl:justify-end"
		>
			<BroadcastsListSearch
				query={data.searchQuery}
				{scope}
				{hasQuery}
				onSubmit={submitSearch}
				onClear={clearSearch}
			/>
			{#if data.isAuthenticated}
				{#if data.canHost}
					<Button href={resolve('/broadcasts/new')} class="w-full justify-center gap-1.5 sm:w-auto">
						<Plus class="h-4 w-4" />
						{strings.broadcasts.createTitle}
					</Button>
				{:else}
					<Button
						class="w-full justify-center gap-1.5 sm:w-auto"
						onclick={() => (showSubscriptionPrompt = true)}
					>
						<Lock class="h-4 w-4" />
						{strings.broadcasts.createTitle}
					</Button>
				{/if}
			{/if}
		</div>
	</div>

	{#if groups.live.length > 0}
		<BroadcastListSection
			tone="live"
			title={strings.broadcasts.liveSectionTitle}
			broadcasts={groups.live}
			{showOwnerActions}
		/>
	{/if}

	{#if groups.scheduled.length > 0}
		<BroadcastListSection
			tone="scheduled"
			title={strings.broadcasts.scheduledSectionTitle}
			description={strings.broadcasts.scheduledSectionDesc}
			broadcasts={groups.scheduled}
			{showOwnerActions}
		/>
	{/if}

	{#if groups.replays.length > 0}
		<BroadcastListSection
			tone="replay"
			title={strings.broadcasts.replaysSectionTitle}
			description={strings.broadcasts.replaysSectionDesc}
			broadcasts={groups.replays}
			{showOwnerActions}
		/>
	{:else if scopedBroadcasts.length === 0}
		<BroadcastsListEmpty kind={emptyKind} />
	{/if}
</div>
