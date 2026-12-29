<script lang="ts">
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { goto, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		ArrowLeft,
		BadgeCheck,
		Layers,
		Lock,
		Plus,
		Radio,
		UserRound,
		Users
	} from '@lucide/svelte';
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
	import BroadcastCreateEditFlow from './BroadcastCreateEditFlow.svelte';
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
	let lastCreateQueryKey = '';

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		const editId = page.url.searchParams.get('edit');
		const wantsCreate = page.url.searchParams.get('create') === '1' || Boolean(editId);
		const key = wantsCreate ? (editId ?? 'create') : '';
		if (key === lastCreateQueryKey) return;
		lastCreateQueryKey = key;
		if (!wantsCreate) {
			if (createOpen) createOpen = false;
			return;
		}
		if (typeof window !== 'undefined') {
			const url = new URL(window.location.href);
			let cleaned = false;
			for (const name of [...url.searchParams.keys()]) {
				if (name.startsWith('/')) {
					url.searchParams.delete(name);
					cleaned = true;
				}
			}
			if (cleaned) window.history.replaceState(window.history.state, '', url);
		}
		createOpen = false;
		createData = null;
		void (async () => {
			await loadCreateOptions(editId);
			if (lastCreateQueryKey !== key) return;
			createOpen = true;
		})();
	});

	async function loadCreateOptions(editId: string | null = null) {
		const request = ++createRequest;
		createLoading = true;
		createError = '';
		try {
			const response = await fetch(
				'/api/broadcasts/create-options' + (editId ? `?edit=${encodeURIComponent(editId)}` : ''),
				{
					headers: { accept: 'application/json' }
				}
			);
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
		createData = null;
		createOpen = true;
		if (typeof window !== 'undefined') {
			const url = new URL(window.location.href);
			for (const key of [...url.searchParams.keys()]) {
				if (key.startsWith('/')) url.searchParams.delete(key);
			}
			url.searchParams.set('create', '1');
			url.searchParams.delete('edit');
			if (!url.searchParams.get('step')) url.searchParams.set('step', 'details');
			window.history.replaceState(window.history.state, '', url);
		}
		void loadCreateOptions();
	}

	let hadCreateOpen = false;
	$effect(() => {
		if (createOpen) {
			hadCreateOpen = true;
			return;
		}
		if (!hadCreateOpen || typeof window === 'undefined') return;
		hadCreateOpen = false;
		const url = new URL(window.location.href);
		for (const key of [...url.searchParams.keys()]) {
			if (key.startsWith('/')) url.searchParams.delete(key);
		}
		url.searchParams.delete('create');
		url.searchParams.delete('step');
		url.searchParams.delete('edit');
		window.history.replaceState(window.history.state, '', url);
		createData = null;
		createError = '';
	});

	function handleCreateClick(event: MouseEvent) {
		event.preventDefault();
		openCreateDrawer();
	}

	function retryCreateOptions() {
		void loadCreateOptions(page.url.searchParams.get('edit'));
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
	const desktopCreateScreen = $derived(createOpen && !compact);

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
	<title
		>{pageTitle(
			createOpen
				? createData?.editing
					? strings.broadcasts.editPageTitle
					: strings.broadcasts.createTitle
				: strings.broadcasts.pageTitle
		)}</title
	>
	<meta
		name="description"
		content={createOpen
			? strings.broadcasts.newPageMetaDescription
			: strings.broadcasts.metaDescription}
	/>
</svelte:head>

{#if desktopCreateScreen}
	<div class="layout-content space-y-5 py-8 md:px-10 md:py-12" style="max-width: 1240px">
		<a
			href={resolve('/broadcasts')}
			class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			{strings.broadcasts.backToBroadcasts}
		</a>

		<h1
			class="text-[clamp(2.5rem,4.2vw,3.75rem)] leading-[0.98] font-extrabold tracking-[-0.045em]"
		>
			{createData?.editing ? strings.broadcasts.editPageTitle : strings.broadcasts.createTitle}
		</h1>

		{#if createData?.hasActive}
			<div class="rounded-2xl border border-warning-500/30 bg-warning-500/10 p-5">
				<p class="text-sm font-semibold">{strings.broadcasts.alreadyHasActiveTitle}</p>
				<p class="mt-1 text-xs text-muted-foreground">
					{strings.broadcasts.alreadyHasActiveDesc}
				</p>
				<Button href={resolve('/broadcasts')} variant="outline" size="sm" class="mt-3">
					{strings.broadcasts.toMyBroadcastsBtn}
				</Button>
			</div>
		{:else}
			<BroadcastCreateEditFlow
				data={createData}
				loading={createLoading}
				error={createError}
				onRetry={retryCreateOptions}
				bind:open={createOpen}
			/>
		{/if}
	</div>
{:else}
	<div
		class="layout-content space-y-5 pt-8 pb-32 md:px-10 md:pt-12 md:pb-12"
		style="max-width: 1240px"
	>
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

		<div class="flex flex-wrap items-center gap-3">
			<Tabs
				items={scopeItems}
				value={scope}
				onValueChange={setScope}
				orientation="horizontal"
				ariaLabel={strings.broadcasts.scopeGroupAria}
			/>

			<div
				class="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end"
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
							href={`${resolve('/broadcasts')}?create=1&step=details`}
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
				href={`${resolve('/broadcasts')}?create=1&step=details`}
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
	<BroadcastCreateEditFlow
		data={createData}
		loading={createLoading}
		error={createError}
		onRetry={retryCreateOptions}
		bind:open={createOpen}
	/>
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
