<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { goto, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { BadgeCheck, Layers, Lock, Plus, Radio, UserRound, Users } from '@lucide/svelte';
	import { Alert } from '$lib/shared/ui/alert';
	import { Button } from '$lib/shared/ui/button';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { Tabs } from '$lib/shared/ui/tabs';
	import { normalizeBroadcastSearch } from '$lib/entities/broadcast';
	import type { BroadcastsListPageData } from '$lib/server/broadcasts-list-page';
	import type { BroadcastsNewPageData } from '$lib/server/broadcasts-new-page';
	import BroadcastCreateDrawer from './list-parts/BroadcastCreateDrawer.svelte';
	import BroadcastCreateFlow from './BroadcastCreateFlow.svelte';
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
	import BroadcastsSubscriptionPrompt from './list-parts/BroadcastsSubscriptionPrompt.svelte';

	let { data }: { data: BroadcastsListPageData } = $props();

	let showSubscriptionPrompt = $state(false);
	let createOpen = $state(false);
	let createLoading = $state(false);
	let createError = $state('');
	let createData = $state<BroadcastsNewPageData | null>(null);
	let createRequest = 0;
	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	async function loadCreateOptions() {
		const request = ++createRequest;
		createLoading = true;
		createError = '';
		try {
			const response = await fetch('/api/broadcasts/create-options', {
				headers: { accept: 'application/json' }
			});
			const payload = (await response.json().catch(() => null)) as
				{ error?: string } | BroadcastsNewPageData | null;
			if (!response.ok) {
				throw new Error(
					(payload && 'error' in payload && payload.error) || strings.broadcasts.formDrawerLoadError
				);
			}
			if (request !== createRequest || !payload) return;
			createData = payload as BroadcastsNewPageData;
		} catch (error) {
			if (request !== createRequest) return;
			createError = error instanceof Error ? error.message : strings.broadcasts.formDrawerLoadError;
		} finally {
			if (request === createRequest) createLoading = false;
		}
	}

	function openCreateDrawer() {
		createOpen = true;
		if (!createData) void loadCreateOptions();
	}

	function handleCreateClick(event: MouseEvent) {
		event.preventDefault();
		openCreateDrawer();
	}

	function retryCreateOptions() {
		void loadCreateOptions();
	}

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
	const emptyTitle = $derived(
		emptyKind === 'search'
			? strings.broadcasts.listSearchEmptyTitle
			: emptyKind === 'all'
				? strings.broadcasts.emptyAllTitle
				: emptyKind === 'mine'
					? strings.broadcasts.emptyMineTitle
					: strings.broadcasts.emptyScopeTitle
	);
	const emptyDescription = $derived(
		emptyKind === 'search'
			? strings.broadcasts.listSearchEmptyDesc
			: strings.broadcasts.emptyDescription
	);
	const showOwnerActions = $derived(scope === 'mine' && Boolean(data.currentUserId));
	const desktopCreateScreen = $derived(
		createOpen && !compact && createData !== null && !createError
	);
	const mobileCreateFlow = $derived(
		createOpen && compact && createData !== null && !createError && !createData.hasActive
	);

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

{#if desktopCreateScreen && createData}
	<div class="layout-content max-w-5xl space-y-6 py-8 md:py-12">
		<BroadcastCreateFlow data={createData} bind:open={createOpen} />
	</div>
{:else if createOpen && !compact && createError}
	<div class="layout-content max-w-3xl space-y-4 py-8 md:py-12">
		<Alert variant="error">{createError}</Alert>
		<div class="flex flex-wrap gap-2">
			<Button type="button" onclick={retryCreateOptions}>
				{strings.broadcasts.formDrawerRetry}
			</Button>
			<Button type="button" variant="outline" onclick={() => (createOpen = false)}>
				{strings.common.close}
			</Button>
		</div>
	</div>
{:else}
	<div class="layout-content space-y-8 pt-8 pb-32 md:pt-12 md:pb-12">
		<BroadcastsListHero
			liveCount={groups.live.length}
			scheduledCount={groups.scheduled.length}
			replayCount={groups.replays.length}
		/>

		{#if data.isAuthenticated}
			{#if notice}
				<Alert variant="success">
					{notice === 'created'
						? strings.broadcasts.createdNotice
						: strings.broadcasts.updatedNotice}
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
						<Button
							href={resolve('/broadcasts/new')}
							data-create-cta
							onclick={handleCreateClick}
							class="create-cta-inline hidden w-full justify-center gap-1.5 sm:inline-flex sm:w-auto"
						>
							<Plus class="h-4 w-4" />
							{strings.broadcasts.createTitle}
						</Button>
					{:else}
						<Button
							class="create-cta-inline hidden w-full justify-center gap-1.5 sm:inline-flex sm:w-auto"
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
			<Empty>
				<EmptyMedia variant="icon"><Radio class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
				<EmptyHeader>
					<EmptyTitle>{emptyTitle}</EmptyTitle>
					<EmptyDescription>{emptyDescription}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		{/if}
	</div>
{/if}

{#if data.isAuthenticated}
	{#if data.canHost}
		<span class="contents" data-mobile-create-wrap>
			<Button
				href={resolve('/broadcasts/new')}
				data-create-cta
				onclick={handleCreateClick}
				class="create-cta-fixed fixed right-4 z-30 min-h-12 rounded-full px-5 shadow-xl sm:hidden"
			>
				<Plus class="h-4 w-4" />
				{strings.broadcasts.formCreateShort}
			</Button>
		</span>
	{:else}
		<Button
			type="button"
			onclick={() => (showSubscriptionPrompt = true)}
			class="create-cta-fixed fixed right-4 z-30 min-h-12 rounded-full px-5 shadow-xl sm:hidden"
		>
			<Lock class="h-4 w-4" />
			{strings.broadcasts.formCreateShort}
		</Button>
	{/if}
{/if}

{#if compact}
	{#if mobileCreateFlow && createData}
		<BroadcastCreateFlow data={createData} bind:open={createOpen} />
	{:else}
		<BroadcastCreateDrawer
			open={createOpen}
			loading={createLoading}
			error={createError}
			data={createData}
			onClose={() => (createOpen = false)}
			onRetry={retryCreateOptions}
		/>
	{/if}
{/if}

<style>
	:global(.create-cta-fixed) {
		bottom: calc(1rem + env(safe-area-inset-bottom));
	}

	:global(body:has(.global-audio-player)) :global(.create-cta-fixed) {
		bottom: calc(5rem + env(safe-area-inset-bottom));
	}

	@media (max-width: 960px) and (max-height: 500px) and (orientation: landscape) {
		:global(.create-cta-inline) {
			display: none !important;
		}
		:global(.create-cta-fixed) {
			display: inline-flex !important;
		}
	}
</style>
