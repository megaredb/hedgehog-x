<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { onMount, untrack } from 'svelte';
	import { pushState } from '$app/navigation';
	import { page } from '$app/state';
	import type { ShowcaseBook } from '$lib/types/showcase';
	import { strings } from '$lib/constants/strings';

	import ShowcaseBackground from '$lib/components/showcase/ShowcaseBackground.svelte';
	import ShowcaseItem from '$lib/components/showcase/ShowcaseItem.svelte';
	import ShowcaseNav from '$lib/components/showcase/ShowcaseNav.svelte';
	import { resolve } from '$app/paths';
	import { ChevronUp, ChevronDown } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import { fade } from 'svelte/transition';

	let { data }: { data: { books: ShowcaseBook[] } } = $props();
	const showcaseBooks = $derived(data.books);
	const isAdmin = $derived(
		['admin', 'author'].includes((page.data as { userRole?: string | null }).userRole ?? '')
	);

	// Initialize start index at declaration to avoid hydration mismatch
	let initialIndex = 0;
	const initialBookId = page.url.searchParams.get('book');
	if (initialBookId) {
		const foundIndex = untrack(() => data.books.findIndex((b) => b.id === initialBookId));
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
			if (bookIdFromUrl) {
				const index = showcaseBooks.findIndex((b) => b.id === bookIdFromUrl);
				if (index !== -1 && index !== currentIndex) {
					currentIndex = index;
					scrollToIndex(index, 'smooth');
				}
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
			}, 800);
		}
	}

	function updateUrl(bookId: string) {
		const url = new URL(window.location.href);
		url.searchParams.set('book', bookId);
		// Shallow URL update without full page reload
		pushState(resolve((url.pathname + url.search) as '/'), page.state);
	}

	function handleSectionVisible(index: number) {
		// Update current book only during manual user scroll
		if (!isProgrammaticScroll && currentIndex !== index) {
			currentIndex = index;
			updateUrl(showcaseBooks[index].id);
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
		<div class="relative z-10 flex flex-1 items-center justify-center px-6 text-center">
			<div class="max-w-md space-y-3">
				<h1 class="type-page-title">{strings.home.emptyTitle}</h1>
				<p class="text-sm text-muted-foreground">
					{isAdmin ? strings.home.emptyDescriptionAdmin : strings.home.emptyDescription}
				</p>
				<Button href={resolve('/books')} variant="outline">{strings.home.goToCatalog}</Button>
			</div>
		</div>
	{/if}

	<!-- Showcase scroll viewport -->
	<div
		bind:this={scrollContainer}
		data-page-scroller
		class="absolute inset-0 no-scrollbar w-full snap-y snap-mandatory overflow-y-scroll"
	>
		{#each showcaseBooks as book, index (book.id)}
			<ShowcaseItem {book} {index} onVisible={handleSectionVisible} />
		{/each}
	</div>

	<!-- Scroll up indicator -->
	{#if currentIndex > 0}
		<button
			type="button"
			transition:fade={{ duration: 300 }}
			onclick={() => {
				currentIndex = currentIndex - 1;
				updateUrl(showcaseBooks[currentIndex].id);
				scrollToIndex(currentIndex);
			}}
			class="showcase-scroll-indicator pointer-events-auto absolute top-4 left-1/2 z-20 flex -translate-x-1/2 animate-bounce cursor-pointer flex-col items-center gap-1 text-foreground/60 transition-colors duration-300 select-none hover:text-foreground md:top-16"
			title={strings.home.prevBookAria}
			aria-label={strings.home.prevBookAria}
		>
			<ChevronUp class="h-8 w-8" />
		</button>
	{/if}

	<a
		href={resolve('/books')}
		class="showcase-all-books pointer-events-auto absolute top-5 left-5 z-20 rounded-full border border-border/40 bg-background/60 px-4 py-2 text-sm font-medium backdrop-blur-md transition-colors hover:bg-background/90"
	>
		{strings.common.allBooks}
	</a>

	<!-- Scroll down indicator -->
	{#if currentIndex < showcaseBooks.length - 1}
		<button
			type="button"
			transition:fade={{ duration: 300 }}
			onclick={() => {
				currentIndex = currentIndex + 1;
				updateUrl(showcaseBooks[currentIndex].id);
				scrollToIndex(currentIndex);
			}}
			class="showcase-scroll-indicator pointer-events-auto absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 animate-bounce cursor-pointer flex-col items-center gap-1 text-foreground/60 transition-colors duration-300 select-none hover:text-foreground md:bottom-8"
			title={strings.home.nextBookAria}
			aria-label={strings.home.nextBookAria}
		>
			<ChevronDown class="h-8 w-8" />
		</button>
	{/if}

	<!-- Navigation controls -->
	{#if showcaseBooks.length > 0}
		<ShowcaseNav
			books={showcaseBooks}
			{currentIndex}
			{isVideoPlaying}
			onToggleVideo={toggleVideo}
			onScrollTo={(idx) => {
				currentIndex = idx;
				updateUrl(showcaseBooks[idx].id);
				scrollToIndex(idx);
			}}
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
		.showcase-all-books,
		.showcase-scroll-indicator {
			display: none;
		}
	}
</style>
