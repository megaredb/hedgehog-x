<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import {
		BookOpen,
		ExternalLink,
		Globe,
		Heart,
		Info,
		Megaphone,
		Settings,
		Users
	} from '@lucide/svelte';
	import { dirtyForm } from '$lib/shared/lib/actions/autosave';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import type { AdSettings } from '$lib/entities/ad';
	import type { AdminSitePageData as AdminSiteLoadData } from '$lib/server/admin-site-page';
	import {
		SiteAboutTab,
		SiteAdsTab,
		SiteCommunityTab,
		SiteGuideTab,
		SiteMainFields,
		SiteSettingsTab,
		SiteSupportTab,
		SiteTabSwitchConfirm,
		SiteTranslatorsSection,
		SITE_PAGE_TAB_LABELS,
		buildSitePageDataJson,
		buildSiteTabSearch,
		cloneAdSettings,
		createSiteContentState,
		createSiteTranslatorFormState,
		hasUnsavedSiteChanges,
		isSiteContentPageKey,
		parseSitePageTab,
		siteContentSnapshot,
		type SiteBlockDragState,
		type SiteContentPageKey,
		type SitePageKey,
		type SiteTranslatorFormState
	} from './site-parts';

	// `isFullAdmin` comes from the parent admin layout load.
	type AdminSitePageData = AdminSiteLoadData & { isFullAdmin: boolean };

	let { data }: { data: AdminSitePageData } = $props();

	let activePage = $state<SitePageKey>(parseSitePageTab(page.url.searchParams.get('tab')));

	const pageTabs: TabItem<SitePageKey>[] = [
		{ value: 'about', label: 'Сайт', icon: Info },
		{ value: 'support', label: SITE_PAGE_TAB_LABELS.support, icon: Heart },
		{ value: 'community', label: SITE_PAGE_TAB_LABELS.community, icon: Users },
		{ value: 'ads', label: SITE_PAGE_TAB_LABELS.ads, icon: Megaphone },
		{ value: 'settings', label: SITE_PAGE_TAB_LABELS.settings, icon: Settings },
		{ value: 'guide', label: SITE_PAGE_TAB_LABELS.guide, icon: BookOpen }
	];

	const hasPublicPage = $derived(
		activePage === 'about' || activePage === 'support' || activePage === 'community'
	);
	let adSettings = $state<AdSettings>(untrack(() => structuredClone(data.adSettings)));
	let adBaseline = $state<AdSettings>(untrack(() => structuredClone(data.adSettings)));
	let adDirty = $state(false);
	let adPending = $state(false);
	let adSaved = $state(false);
	let guideDirty = $state(false);
	let guidePending = $state(false);
	let guideSaved = $state(false);
	let pageDirty = $state<Record<'about' | 'support' | 'community', boolean>>({
		about: false,
		support: false,
		community: false
	});
	let pagePending = $state(false);
	let pageSaved = $state(false);
	let pageFormEl = $state<HTMLFormElement | null>(null);
	let confirmTabSwitchOpen = $state(false);
	let pendingTabTarget = $state<SitePageKey | null>(null);
	let offlineWarmAll = $state(untrack(() => data.featureSettings.offlineWarmAll));
	let hideChapterNavButtons = $state(untrack(() => data.featureSettings.hideChapterNavButtons));
	let snowfallEnabled = $state(untrack(() => data.featureSettings.snowfallEnabled));
	let timecodeSubmissionsEnabled = $state(
		untrack(() => data.featureSettings.timecodeSubmissionsEnabled)
	);
	let timecodeSubmissionsAccessMode = $state<'all' | 'whitelist'>(
		untrack(() => data.featureSettings.timecodeSubmissionsAccessMode)
	);
	let donorsPageEnabled = $state(untrack(() => data.featureSettings.donorsPageEnabled));
	let donorsLeaderboardUnlimited = $state(
		untrack(() => data.featureSettings.donorsLeaderboardUnlimited)
	);
	let donorsLeaderboardLimit = $state(untrack(() => data.featureSettings.donorsLeaderboardLimit));
	let broadcastWhatsAvailableItems = $state(
		untrack(() => data.featureSettings.broadcastWhatsAvailableItems.join('\n'))
	);

	const initialContent = untrack(() => createSiteContentState(data.pages));
	let about = $state(initialContent.about);
	let support = $state(initialContent.support);
	let community = $state(initialContent.community);

	let aboutBlockDrag = $state<SiteBlockDragState>({ key: null, over: null });
	let translatorForm = $state<SiteTranslatorFormState>(
		untrack(() => createSiteTranslatorFormState(data.translators))
	);

	function pageStateSnapshot(key: SiteContentPageKey): string {
		return siteContentSnapshot({ about, support, community }, key);
	}
	let pageBaselines = $state<Record<SiteContentPageKey, string>>({
		about: pageStateSnapshot('about'),
		support: pageStateSnapshot('support'),
		community: pageStateSnapshot('community')
	});

	function resetCurrentPageEdits() {
		const key = activePage;
		if (!isSiteContentPageKey(key)) return;
		const draft = JSON.parse(pageBaselines[key]) as Record<string, unknown>;
		if (key === 'about') Object.assign(about, draft);
		else if (key === 'support') Object.assign(support, draft);
		else Object.assign(community, draft);
		pageDirty[key] = false;
		pageSaved = false;
	}

	function rememberPageBaseline(key: SiteContentPageKey) {
		pageBaselines[key] = pageStateSnapshot(key);
	}

	function cancelAdEdits() {
		adSettings = cloneAdSettings(adBaseline);
		adDirty = false;
		adSaved = false;
	}

	function rememberAdBaseline() {
		adBaseline = cloneAdSettings(adSettings);
	}

	$effect(() => {
		const tab = page.url.searchParams.get('tab');
		if (
			tab === 'about' ||
			tab === 'support' ||
			tab === 'community' ||
			tab === 'ads' ||
			tab === 'settings' ||
			tab === 'guide'
		) {
			if (tab !== activePage) activePage = tab;
		}
	});

	function hasUnsavedOnCurrentTab(): boolean {
		return hasUnsavedSiteChanges(activePage, {
			adDirty,
			adPending,
			pageDirty,
			pagePending,
			guideDirty,
			guidePending
		});
	}

	function applySelectPage(tab: SitePageKey) {
		activePage = tab;
		pageSaved = false;
		adSaved = false;
		guideSaved = false;
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/site') + buildSiteTabSearch(page.url, tab), {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	function selectPage(tab: SitePageKey) {
		if (tab === activePage) return;
		if (hasUnsavedOnCurrentTab()) {
			pendingTabTarget = tab;
			confirmTabSwitchOpen = true;
			return;
		}
		applySelectPage(tab);
	}

	function confirmTabSwitch() {
		const target = pendingTabTarget;
		confirmTabSwitchOpen = false;
		pendingTabTarget = null;
		if (activePage === 'ads') cancelAdEdits();
		else if (activePage === 'guide') {
			guideDirty = false;
			guidePending = false;
			guideSaved = false;
		} else resetCurrentPageEdits();
		if (target) applySelectPage(target);
	}

	function cancelTabSwitch() {
		confirmTabSwitchOpen = false;
		pendingTabTarget = null;
	}
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.siteTitle)}</title>
</svelte:head>

<div class="space-y-6">
	<PageHeader title={adminStrings.siteTitle} icon={Globe} />
	<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
		<div class="min-w-0 sm:flex-1">
			<Tabs
				items={pageTabs}
				value={activePage}
				onValueChange={(value) => selectPage(value as SitePageKey)}
				ariaLabel="Разделы страницы сайта"
			/>
		</div>
		{#if hasPublicPage}
			<a
				href={resolve(
					activePage === 'about' ? '/about' : activePage === 'support' ? '/support' : '/community'
				)}
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex shrink-0 items-center gap-1 px-3 text-xs text-muted-foreground hover:text-foreground"
			>
				{adminStrings.siteOpenPageLink}
				<ExternalLink class="h-3 w-3" />
			</a>
		{/if}
	</div>

	{#if activePage === 'ads'}
		<SiteAdsTab
			bind:settings={adSettings}
			bind:dirty={adDirty}
			bind:pending={adPending}
			bind:saved={adSaved}
			onCancel={cancelAdEdits}
			onSaved={rememberAdBaseline}
		/>
	{:else if activePage === 'settings'}
		<SiteSettingsTab
			bind:hideChapterNavButtons
			bind:snowfallEnabled
			bind:offlineWarmAll
			bind:timecodeSubmissionsEnabled
			bind:timecodeSubmissionsAccessMode
			bind:donorsPageEnabled
			bind:donorsLeaderboardUnlimited
			bind:donorsLeaderboardLimit
			bind:broadcastWhatsAvailableItems
			bind:feedbackUrl={about.feedbackUrl}
			isFullAdmin={data.isFullAdmin}
		/>
	{:else if activePage === 'guide'}
		<SiteGuideTab
			settings={data.guideSettings}
			bind:dirty={guideDirty}
			bind:pending={guidePending}
			bind:saved={guideSaved}
		/>
	{:else if isSiteContentPageKey(activePage)}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="text-base">{SITE_PAGE_TAB_LABELS[activePage]}</CardTitle>
				<CardDescription class="mt-1 text-xs">
					{adminStrings.sitePageDesc}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{#key activePage}
					{@const currentTabKey = activePage}
					<div class="flex flex-col gap-4">
						<form
							id="site-page-form"
							bind:this={pageFormEl}
							method="POST"
							action="?/savePage"
							use:enhance={() => {
								pagePending = true;
								return async ({ update, result }) => {
									await preserveScroll(() => update({ reset: false, invalidateAll: false }));
									pagePending = false;
									if (result.type === 'success') {
										pageDirty[currentTabKey] = false;
										pageSaved = true;
										if (isSiteContentPageKey(currentTabKey)) rememberPageBaseline(currentTabKey);
									}
								};
							}}
							use:dirtyForm={{
								onDirtyChange: (v) => {
									pageDirty[currentTabKey] = v;
									if (v) pageSaved = false;
								}
							}}
							class="contents"
						>
							<input type="hidden" name="key" value={activePage} />
							<input
								type="hidden"
								name="data"
								value={buildSitePageDataJson(currentTabKey, { about, support, community })}
							/>
							{#if activePage === 'about'}
								<SiteMainFields bind:page={about} showContent={false} />
								<SiteAboutTab bind:about blockDrag={aboutBlockDrag} />
							{:else if activePage === 'support'}
								<SiteMainFields bind:page={support} />
								<SiteSupportTab bind:support />
							{:else}
								<SiteMainFields bind:page={community} />
								<SiteCommunityTab bind:community />
							{/if}
							<AdminFormSaveBar
								dirty={pageDirty[currentTabKey]}
								pending={pagePending}
								justSaved={pageSaved}
								sticky
								hideWhenClean
								onCancel={resetCurrentPageEdits}
							/>
						</form>
						{#if activePage === 'about'}
							<SiteTranslatorsSection
								translators={data.translators}
								bind:translatorForm
								bind:sectionOrder={about.sectionOrder}
								blockDrag={aboutBlockDrag}
							/>
						{/if}
					</div>
				{/key}
			</CardContent>
		</Card>
	{/if}
</div>

<SiteTabSwitchConfirm
	bind:open={confirmTabSwitchOpen}
	onConfirm={confirmTabSwitch}
	onCancel={cancelTabSwitch}
/>
