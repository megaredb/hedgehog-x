<script lang="ts">
	import { resolve } from '$app/paths';
	import { ExternalLink, Heart, Info, Megaphone, Settings, Users } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { SITE_PAGE_TAB_LABELS, type SitePageKey } from './site-page';

	let { activePage, onSelect }: { activePage: SitePageKey; onSelect: (tab: SitePageKey) => void } =
		$props();

	const hasPublicPage = $derived(
		activePage === 'about' || activePage === 'support' || activePage === 'community'
	);

	const pageTabs = [
		{ key: 'about', label: SITE_PAGE_TAB_LABELS.about, icon: Info },
		{ key: 'support', label: SITE_PAGE_TAB_LABELS.support, icon: Heart },
		{ key: 'community', label: SITE_PAGE_TAB_LABELS.community, icon: Users },
		{ key: 'ads', label: SITE_PAGE_TAB_LABELS.ads, icon: Megaphone },
		{ key: 'settings', label: SITE_PAGE_TAB_LABELS.settings, icon: Settings }
	] as const;
</script>

<div class="flex flex-wrap gap-1 rounded-xl border bg-muted/30 p-1">
	{#each pageTabs as tab (tab.key)}
		{@const TabIcon = tab.icon}
		<button
			type="button"
			class="inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition {activePage ===
			tab.key
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => onSelect(tab.key)}
		>
			<TabIcon class="h-4 w-4" />
			{tab.label}
		</button>
	{/each}
	{#if hasPublicPage}
		<a
			href={resolve(
				activePage === 'about' ? '/about' : activePage === 'support' ? '/support' : '/community'
			)}
			target="_blank"
			rel="noopener noreferrer"
			class="ml-auto inline-flex shrink-0 items-center gap-1 px-3 text-xs text-muted-foreground hover:text-foreground"
		>
			{adminStrings.siteOpenPageLink}
			<ExternalLink class="h-3 w-3" />
		</a>
	{/if}
</div>
