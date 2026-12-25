<script lang="ts">
	import type { HomePageData } from '$lib/server/home-page';
	import { pageTitle } from '$lib/shared/constants';
	import { onMount, untrack } from 'svelte';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import { strings } from '$lib/shared/constants';
	import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '$lib/shared/ui/empty';

	import ShowcaseBackground from '$lib/features/showcase/ui/ShowcaseBackground.svelte';
	import ShowcaseItem from '$lib/features/showcase/ui/ShowcaseItem.svelte';
	import ShowcaseNav from '$lib/features/showcase/ui/ShowcaseNav.svelte';
	import {
		SHOWCASE_SCROLL_SETTLE_MS,
		ShowcaseScrollControls,
		showcaseBookHref,
		showcaseIndexForBook,
		showcaseVisibleIndex
	} from '$lib/features/showcase/ui/showcase-parts';
	import { resolve } from '$app/paths';

	let { data }: { data: HomePageData } = $props();
	const showcaseBooks = $derived(data.books);
	const isAdmin = $derived(
		['admin', 'author'].includes((page.data as { userRole?: string | null }).userRole ?? '')
	);

	// Initialize start index at declaration to avoid hydration mismatch
	let initialIndex = 0;
	const initialBookId = page.url.searchParams.get('book');
	if (initialBookId) {
		const foundIndex = untrack(() => showcaseIndexForBook(data.books, initialBookId));
		if (foundIndex !== -1) {
			initialIndex = foundIndex;
		}
	}

	let currentIndex = $state(initialIndex);
	// Video backgrounds play by default; a saved user preference can disable them.
	let isVideoPlaying = $state(true);
	let scrollContainer: HTMLDivElement | null = $state(null);
	let isProgrammaticScroll = $state(false);
	let scrollTimeoutId: number | undefined;

	onMount(() => {
		// Restore video preference from localStorage
		const storedVideoPref = localStorage.getItem('videoBackgroundPlaying');
		if (storedVideoPref !== null) {
			isVideoPlaying = storedVideoPref === 'true';
		}

		// Scroll to initial book if not the first one
		if (currentIndex !== 0) {
			scrollToIndex(currentIndex, 'instant');
		}

		const handlePopState = () => {
			const bookIdFromUrl = page.url.searchParams.get('book');
			const index = showcaseIndexForBook(showcaseBooks, bookIdFromUrl);
			if (index !== -1 && index !== currentIndex) {
				currentIndex = index;
				scrollToIndex(index, 'smooth');
			}
		};

		window.addEventListener('popstate', handlePopState);
		return () => {
			window.removeEventListener('popstate', handlePopState);
			if (scrollTimeoutId) {
				clearTimeout(scrollTimeoutId);
			}
		};
	});

	function toggleVideo() {
		isVideoPlaying = !isVideoPlaying;
		localStorage.setItem('videoBackgroundPlaying', String(isVideoPlaying));
	}

	function scrollToIndex(index: number, behavior: ScrollBehavior = 'smooth') {
		if (!scrollContainer) return;
		const sections = scrollContainer.querySelectorAll('section');
		if (sections[index]) {
			isProgrammaticScroll = true;
			if (scrollTimeoutId) {
				clearTimeout(scrollTimeoutId);
			}
			sections[index].scrollIntoView({ behavior, block: 'start' });

			// Reset programmatic flag after scroll completes
			scrollTimeoutId = window.setTimeout(() => {
				isProgrammaticScroll = false;
				scrollTimeoutId = undefined;
			}, SHOWCASE_SCROLL_SETTLE_MS);
		}
	}

	function updateUrl(bookId: string) {
		// Shallow URL update without full page reload
		pushState(resolve(showcaseBookHref(window.location.href, bookId) as '/'), page.state);
	}

	function selectIndex(index: number) {
		currentIndex = index;
		updateUrl(showcaseBooks[index].id);
		scrollToIndex(index);
	}

	function handleSectionVisible(index: number) {
		// Update current book only during manual user scroll
		const nextIndex = showcaseVisibleIndex(index, currentIndex, isProgrammaticScroll);
		if (nextIndex !== null) {
			currentIndex = nextIndex;
			updateUrl(showcaseBooks[nextIndex].id);
		}
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.home.pageTitle)}</title>
	<meta name="description" content={strings.home.metaDescription} />
</svelte:head>

<!-- Showcase container -->
<div
	class="home-showcase relative isolate flex min-h-0 w-full flex-1 flex-col overflow-hidden overflow-x-clip"
>
	<ShowcaseBackground books={showcaseBooks} {currentIndex} {isVideoPlaying} />

	{#if showcaseBooks.length === 0}
		<Empty class="relative z-10 px-6">
			<EmptyHeader class="max-w-md">
				<EmptyTitle>
					<h1 class="type-page-title">{strings.home.emptyTitle}</h1>
				</EmptyTitle>
				<EmptyDescription>
					{isAdmin ? strings.home.emptyDescriptionAdmin : strings.home.emptyDescription}
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	{/if}

	<!-- Showcase scroll viewport -->
	<div
		bind:this={scrollContainer}
		data-page-scroller
		class="absolute inset-0 no-scrollbar w-full snap-y snap-mandatory overflow-y-scroll"
	>
		{#each showcaseBooks as book, index (book.id)}
			<ShowcaseItem {book} {index} total={showcaseBooks.length} onVisible={handleSectionVisible} />
		{/each}
	</div>

	<a
		href={resolve('/books')}
		class="showcase-all-books pointer-events-auto absolute top-5 left-5 z-20 rounded-full border border-border/40 bg-background/60 px-4 py-2 text-sm font-medium backdrop-blur-md transition-colors hover:bg-background/90"
	>
		{strings.common.allBooks}
	</a>

	<ShowcaseScrollControls books={showcaseBooks} {currentIndex} onNavigate={selectIndex} />

	<!-- Navigation controls -->
	{#if showcaseBooks.length > 0}
		<ShowcaseNav
			books={showcaseBooks}
			{currentIndex}
			{isVideoPlaying}
			onToggleVideo={toggleVideo}
			onScrollTo={selectIndex}
		/>
	{/if}
</div>

<style>
	/* Hide scrollbar for immersive experience */
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}
	.no-scrollbar {
		-ms-overflow-style: none;
		scrollbar-width: none;
	}

	@media (orientation: landscape) and (max-height: 500px) and (max-width: 1100px) {
		.showcase-all-books {
			display: none;
		}
	}
</style>
