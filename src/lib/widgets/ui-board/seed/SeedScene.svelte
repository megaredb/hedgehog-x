<script lang="ts">
	import SeedLinks from './SeedLinks.svelte';
	import SeedNode from './SeedNode.svelte';
	import MainLayoutSchematic from './MainLayoutSchematic.svelte';
	import NavSidebarPreview from './NavSidebarPreview.svelte';
	import PageHeaderPreview from './PageHeaderPreview.svelte';
	import AudioPlayerPreview from './AudioPlayerPreview.svelte';
	import BookSummaryPreview from './BookSummaryPreview.svelte';
	import BookCoverPreview from './BookCoverPreview.svelte';
	import BookStatusBadgePreview from './BookStatusBadgePreview.svelte';
	import BookTitlePreview from './BookTitlePreview.svelte';
	import BookStatsChipsPreview from './BookStatsChipsPreview.svelte';
	import BookActionsPreview from './BookActionsPreview.svelte';
	import BookTabsPreview from './BookTabsPreview.svelte';
	import ChapterListPreview from './ChapterListPreview.svelte';
	import BookmarksEmptyPreview from './BookmarksEmptyPreview.svelte';
	import IllustrationsGalleryPreview from './IllustrationsGalleryPreview.svelte';
	import DiscussionPanelPreview from './DiscussionPanelPreview.svelte';
	import AdBannerPreview from './AdBannerPreview.svelte';
	import BookDetailsPagePreview from './BookDetailsPagePreview.svelte';
	import FuturePagePreview from './FuturePagePreview.svelte';
	import { seedNodesAt } from './seed-model';

	let {
		step,
		plane,
		linksEnabled
	}: {
		step: number;
		plane: HTMLElement | null;
		linksEnabled: boolean;
	} = $props();

	const visible = $derived(seedNodesAt(step));
</script>

<div class="ub-seed-scene" data-seed-scene data-seed-step={step}>
	{#if linksEnabled}
		<SeedLinks {plane} {step} />
	{/if}
	{#each visible as node (node.id)}
		<SeedNode {node}>
			{#if node.id === 'main-layout'}
				<MainLayoutSchematic />
			{:else if node.id === 'nav-sidebar'}
				<NavSidebarPreview />
			{:else if node.id === 'page-header'}
				<PageHeaderPreview />
			{:else if node.id === 'audio-player'}
				<AudioPlayerPreview />
			{:else if node.id === 'book-summary'}
				<BookSummaryPreview />
			{:else if node.id === 'book-cover'}
				<BookCoverPreview />
			{:else if node.id === 'book-status'}
				<BookStatusBadgePreview />
			{:else if node.id === 'book-title'}
				<BookTitlePreview />
			{:else if node.id === 'book-stats'}
				<BookStatsChipsPreview />
			{:else if node.id === 'book-actions'}
				<BookActionsPreview />
			{:else if node.id === 'book-tabs'}
				<BookTabsPreview />
			{:else if node.id === 'chapter-list'}
				<ChapterListPreview />
			{:else if node.id === 'bookmarks-empty'}
				<BookmarksEmptyPreview />
			{:else if node.id === 'illustrations-gallery'}
				<IllustrationsGalleryPreview />
			{:else if node.id === 'discussion-panel'}
				<DiscussionPanelPreview />
			{:else if node.id === 'ad-banner'}
				<AdBannerPreview />
			{:else if node.id === 'book-details'}
				<BookDetailsPagePreview />
			{:else if node.id === 'future-page'}
				<FuturePagePreview />
			{/if}
		</SeedNode>
	{/each}
</div>

<style>
	.ub-seed-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}
	/* Nodes handle their own pointer events (pan still starts on the empty canvas). */
	.ub-seed-scene :global(.ub-seed-node) {
		pointer-events: auto;
	}
</style>
