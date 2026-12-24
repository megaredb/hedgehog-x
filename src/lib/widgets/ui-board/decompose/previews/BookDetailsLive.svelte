<script lang="ts">
	import AdBannerLive from './AdBannerLive.svelte';
	import BookTabsLive from './BookTabsLive.svelte';
	import AudioPlayerBarPreview from './parts/AudioPlayerBarPreview.svelte';
	import BookSummaryPreview from './parts/BookSummaryPreview.svelte';
	import BreadcrumbsPreview from './parts/BreadcrumbsPreview.svelte';
	import NavSidebarPreview from './parts/NavSidebarPreview.svelte';
</script>

<div class="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
	<div class="flex">
		<aside class="hidden w-44 shrink-0 border-r border-border/70 bg-card/60 p-3 md:block">
			<NavSidebarPreview />
			<p class="mt-4 text-[10px] leading-relaxed text-muted-foreground">
				MainLayout → AppNavigation / NavSidebar
			</p>
		</aside>
		<div class="min-w-0 flex-1">
			<div class="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
				<BreadcrumbsPreview />
				<span class="hidden text-[10px] text-muted-foreground sm:inline">
					MainLayout · pages/book-details
				</span>
			</div>
			<div class="space-y-5 p-4 sm:p-5">
				<BookSummaryPreview />
				<BookTabsLive />
				<AdBannerLive />
			</div>
		</div>
	</div>
	<div class="border-t border-border/70 bg-card/60 p-2.5">
		<AudioPlayerBarPreview />
	</div>
</div>
