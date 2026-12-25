<script lang="ts">
	import type { BookPageData } from '$lib/server/book-page';
	import type { LayoutPageData } from '$lib/server/layout-page';

	type PageData = BookPageData & LayoutPageData;
	import { onMount } from 'svelte';
	import { db, type OfflineBook, type OfflineVolume } from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { OpenGraphMeta, formatBookOgTitle } from '$lib/shared/ui/seo';
	import { AdSlot } from '$lib/widgets/ad-banner';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import { Empty } from '$lib/shared/ui/empty';
	import {
		BookVolumesHeader,
		BookVolumesGrid,
		BOOK_VIEW_STORAGE_KEY,
		BOOK_SORT_STORAGE_KEY,
		isBookVolumesView,
		isBookVolumesSort,
		resolveBookVolumes,
		sortBookVolumes,
		type BookVolumesView,
		type BookVolumesSort
	} from './page-parts';

	let { data }: { data: PageData } = $props();

	let viewMode = $state<BookVolumesView>('grid');
	let sortMode = $state<BookVolumesSort>('order');

	onMount(() => {
		try {
			const savedView = localStorage.getItem(BOOK_VIEW_STORAGE_KEY);
			if (isBookVolumesView(savedView)) viewMode = savedView;
			const savedSort = localStorage.getItem(BOOK_SORT_STORAGE_KEY);
			if (isBookVolumesSort(savedSort)) sortMode = savedSort;
		} catch {
			// Storage may be unavailable in private mode.
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(BOOK_VIEW_STORAGE_KEY, viewMode);
			localStorage.setItem(BOOK_SORT_STORAGE_KEY, sortMode);
		} catch {
			// Ignore storage errors.
		}
	});

	// Live query directly resolves from cached Dexie database
	const bookQuery = useDexie(
		() => db.books.get(data.bookId),
		() => undefined,
		() => [data.bookId]
	);
	const volumesQuery = useDexie(
		() => db.volumes.where('bookId').equals(data.bookId).toArray(),
		() => [],
		() => [data.bookId]
	);

	const serverData = $derived(
		data as typeof data & {
			book?: OfflineBook;
			volumes?: OfflineVolume[];
		}
	);
	const isAdminViewer = $derived(Boolean((data as { isAdmin?: boolean }).isAdmin));
	const book = $derived(bookQuery.data ?? serverData.book);
	// SSR already has the complete sorted list; prefer it to avoid a hydration shift
	// when Dexie is still catching up with the server catalog.
	const volumes = $derived(
		resolveBookVolumes(serverData.volumes, volumesQuery.data, isAdminViewer)
	);
	const sortedVolumes = $derived(sortBookVolumes(volumes, sortMode));
	const ogTitle = $derived(formatBookOgTitle(book?.title));
	const totalChapters = $derived(
		volumes.reduce((sum, volume) => sum + (data.volumeStats[volume.id]?.chapterCount ?? 0), 0)
	);
	const totalDuration = $derived(
		volumes.reduce((sum, volume) => sum + (data.volumeStats[volume.id]?.durationSeconds ?? 0), 0)
	);
</script>

<OpenGraphMeta
	title={ogTitle}
	description={book?.description || strings.books.bookMetaDescriptionFallback}
	image={book?.coverUrl}
	type="book"
/>

<svelte:head>
	{#each volumes.slice(0, 4) as volume (volume.id)}
		{#if volume.coverUrl}
			<link rel="preload" as="image" href={resolveMediaUrl(volume.coverUrl)} fetchpriority="high" />
		{/if}
	{/each}
</svelte:head>

<div class="layout-content py-4 md:py-8">
	<BookVolumesHeader
		title={book?.title || strings.common.loading}
		description={book?.description}
		coverUrl={book?.coverUrl}
		blurhash={book?.blurhash}
		volumeCount={volumes.length}
		chapterCount={totalChapters}
		durationSeconds={totalDuration}
		bind:sortMode
		bind:viewMode
	/>

	<h2 class="type-section-title mb-3">{strings.books.volumesHeading}</h2>

	{#if volumes.length === 0}
		<Empty class="rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 p-8 text-center">
			<p class="text-lg text-muted-foreground">{strings.books.volumesEmptyOrLoading}</p>
		</Empty>
	{:else}
		<BookVolumesGrid
			volumes={sortedVolumes}
			{viewMode}
			bookId={data.bookId}
			bookTitle={book?.title}
			volumeStats={data.volumeStats}
		/>
	{/if}

	<div class="mt-8">
		<AdSlot placement="book_below_volumes" />
	</div>
</div>
