<script lang="ts">
	import type { BookPageData } from '$lib/server/book-page';
	import type { LayoutPageData } from '$lib/server/layout-page';

	type PageData = BookPageData & LayoutPageData;
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { db, type OfflineBook, type OfflineVolume } from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { OpenGraphMeta, formatBookOgTitle } from '$lib/shared/ui/seo';
	import {
		ArrowUpDown,
		BookOpen,
		Bookmark,
		Clapperboard,
		Heart,
		Image as ImageIcon,
		LayoutGrid,
		List as ListIcon,
		Clock
	} from '@lucide/svelte';
	import * as Select from '$lib/shared/ui/select';
	import AdSlot from '$lib/features/ads/ui/AdSlot.svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { formatDecimalHours, formatStatNumber, formatVolumeLabel } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';

	let { data }: { data: PageData } = $props();

	const VIEW_STORAGE_KEY = 'hedgehog:volumes-view';
	const SORT_STORAGE_KEY = 'hedgehog:volumes-sort';
	let viewMode = $state<'grid' | 'list'>('grid');
	let sortMode = $state<'order' | 'new' | 'title'>('order');
	const sortLabels: Record<'order' | 'new' | 'title', string> = {
		order: strings.books.sortOrder,
		new: strings.books.sortNew,
		title: strings.books.sortTitle
	};

	onMount(() => {
		try {
			const savedView = localStorage.getItem(VIEW_STORAGE_KEY);
			if (savedView === 'grid' || savedView === 'list') viewMode = savedView;
			const savedSort = localStorage.getItem(SORT_STORAGE_KEY);
			if (savedSort === 'order' || savedSort === 'new' || savedSort === 'title')
				sortMode = savedSort;
		} catch {
			// Storage may be unavailable in private mode.
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
			localStorage.setItem(SORT_STORAGE_KEY, sortMode);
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
	const isVisibleVolume = (volume: OfflineVolume) => isAdminViewer || volume.published !== false;
	const book = $derived(bookQuery.data ?? serverData.book);
	// SSR already has the complete sorted list; prefer it to avoid a hydration shift
	// when Dexie is still catching up with the server catalog.
	const volumes = $derived(
		(serverData.volumes?.length ?? 0) > 0
			? serverData.volumes!.filter(isVisibleVolume)
			: [...volumesQuery.data]
					.filter(isVisibleVolume)
					.sort(
						(a, b) =>
							(a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
							(a.volumeNumber ?? 0) - (b.volumeNumber ?? 0)
					)
	);
	const sortedVolumes = $derived.by(() => {
		const list = [...volumes];
		if (sortMode === 'title') {
			return list.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
		}
		if (sortMode === 'new') {
			return list.sort(
				(a, b) =>
					(b.sortOrder ?? 0) - (a.sortOrder ?? 0) || (b.volumeNumber ?? 0) - (a.volumeNumber ?? 0)
			);
		}
		return list.sort(
			(a, b) =>
				(a.sortOrder ?? 0) - (b.sortOrder ?? 0) || (a.volumeNumber ?? 0) - (b.volumeNumber ?? 0)
		);
	});
	const ogTitle = $derived(formatBookOgTitle(book?.title));

	const VOLUME_STATUS_LABELS: Record<string, string> = {
		ongoing: 'Выходит',
		completed: 'Завершён',
		hatus: 'На паузе',
		dropped: 'Заброшен'
	};
	let hoveredVolumeId = $state<string | null>(null);
	let volumePopupStyle = $state<{ left: number; top: number; width: number } | null>(null);
	const hoveredVolume = $derived(
		hoveredVolumeId ? (sortedVolumes.find((volume) => volume.id === hoveredVolumeId) ?? null) : null
	);
	const hoveredVolumeStats = $derived(
		hoveredVolume ? (data.volumeStats[hoveredVolume.id] ?? null) : null
	);

	function hideVolumePopup() {
		if (hoveredVolumeId !== null) hoveredVolumeId = null;
		if (volumePopupStyle !== null) volumePopupStyle = null;
	}

	function showVolumePopup(event: PointerEvent, volume: OfflineVolume) {
		// Touch has no hover: a tap must never leave a sticky popup behind.
		if (event.pointerType !== 'mouse') return;
		const target = event.currentTarget as HTMLElement | null;
		if (!target) return;
		const rect = target.getBoundingClientRect();
		const viewportWidth = window.innerWidth;
		const viewportHeight = window.innerHeight;
		const width = Math.min(360, Math.max(240, viewportWidth - 16));
		const gap = 12;
		let left = rect.right + gap;
		if (left + width > viewportWidth - 8) left = rect.left - gap - width;
		left = Math.max(8, Math.min(left, viewportWidth - width - 8));
		let top = Math.min(rect.top, viewportHeight - 360 - 8);
		top = Math.max(8, top);
		hoveredVolumeId = volume.id;
		volumePopupStyle = { left, top, width };
	}

	function volumeDurationLabel(seconds: number): string | null {
		if (!Number.isFinite(seconds) || seconds <= 0) return null;
		if (seconds < 3600) return Math.max(1, Math.round(seconds / 60)) + ' мин';
		return formatDecimalHours(seconds) + ' ч';
	}

	onMount(() => {
		const onViewportChange = () => {
			if (hoveredVolumeId !== null) hideVolumePopup();
		};
		window.addEventListener('scroll', onViewportChange, { passive: true, capture: true });
		window.addEventListener('resize', onViewportChange);
		return () => {
			window.removeEventListener('scroll', onViewportChange, true);
			window.removeEventListener('resize', onViewportChange);
		};
	});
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
	<div class="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
		<div>
			<h1 class="type-page-title">
				{book?.title || strings.common.loading}
			</h1>
		</div>

		<div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
			<Select.Root type="single" bind:value={sortMode}>
				<Select.Trigger
					aria-label={strings.books.sortVolumesAria}
					class="h-10 min-w-44 rounded-lg border-border/50 bg-muted/50 px-3 text-sm text-foreground"
				>
					<span class="flex items-center gap-2">
						<ArrowUpDown class="h-4 w-4 text-muted-foreground" />
						<span>{sortLabels[sortMode]}</span>
					</span>
				</Select.Trigger>
				<Select.Content>
					<Select.Item value="order" label={strings.books.sortOrder} />
					<Select.Item value="new" label={strings.books.sortNew} />
					<Select.Item value="title" label={strings.books.sortTitle} />
				</Select.Content>
			</Select.Root>

			<!-- View Mode Toggle -->
			<div class="flex items-center gap-1 rounded-lg border border-border/50 bg-muted/50 p-1">
				<button
					type="button"
					class="flex h-11 w-11 items-center justify-center rounded-md transition-colors {viewMode ===
					'grid'
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => (viewMode = 'grid')}
					aria-pressed={viewMode === 'grid'}
					aria-label={strings.books.viewGridAria}
				>
					<LayoutGrid class="h-5 w-5" />
				</button>
				<button
					type="button"
					class="flex h-11 w-11 items-center justify-center rounded-md transition-colors {viewMode ===
					'list'
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
					onclick={() => (viewMode = 'list')}
					aria-pressed={viewMode === 'list'}
					aria-label={strings.books.viewListAria}
				>
					<ListIcon class="h-5 w-5" />
				</button>
			</div>
		</div>
	</div>

	<h2 class="type-section-title mb-3">{strings.books.volumesHeading}</h2>

	{#if volumes.length === 0}
		<div class="rounded-2xl border-2 border-dashed border-border/50 bg-muted/30 p-8 text-center">
			<p class="text-lg text-muted-foreground">{strings.books.volumesEmptyOrLoading}</p>
		</div>
	{:else}
		<div
			id="volumes"
			class={viewMode === 'grid'
				? 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 md:gap-6 lg:grid-cols-5'
				: 'flex flex-col gap-4'}
		>
			{#each sortedVolumes as volume, i (volume.id)}
				<a
					href={resolve(`/books/${data.bookId}/${volume.id}`)}
					onpointerenter={(event) => showVolumePopup(event, volume)}
					onpointerleave={hideVolumePopup}
					onpointerdown={hideVolumePopup}
					class="group flex {viewMode === 'grid'
						? 'min-h-[18rem] flex-col'
						: 'flex-row'} overflow-hidden rounded-xl border border-border/60 bg-card/50 text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none md:rounded-2xl"
				>
					<div
						class="{viewMode === 'grid'
							? 'aspect-3/4 w-full'
							: 'w-24 shrink-0 sm:w-32 lg:w-40'} relative overflow-hidden bg-muted"
					>
						{#if volume.coverUrl}
							<BlurhashImage
								src={volume.coverUrl}
								blurhash={volume.blurhash}
								alt={strings.books.coverAlt(volume.title)}
								width={300}
								height={400}
								class="absolute inset-0"
								imgClass="transition-transform duration-300 group-hover:scale-[1.02]"
								loading={i < 4 ? 'eager' : 'lazy'}
								fetchpriority={i < 4 ? 'high' : 'auto'}
							/>
						{:else}
							<div class="absolute inset-0 flex items-center justify-center bg-secondary/50">
								<span
									class="px-2 text-center text-xs font-medium text-secondary-foreground/50 sm:text-sm"
									>{strings.books.noCover}</span
								>
							</div>
						{/if}
						{#if formatVolumeLabel(volume)}
							<div
								class="absolute top-2 left-2 rounded-md bg-background/80 px-2 py-1 text-xs font-bold text-foreground shadow-sm backdrop-blur-md"
							>
								{formatVolumeLabel(volume)}
							</div>
						{/if}
						{#if volume.badgeLabel}
							<div
								class="absolute right-2 bottom-2 max-w-[calc(100%-1rem)] truncate rounded-md bg-background/85 px-2 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md"
							>
								{volume.badgeLabel}
							</div>
						{/if}
					</div>

					<div class="flex flex-1 flex-col justify-center p-3 sm:p-4">
						<h2
							class="{viewMode === 'grid'
								? 'text-sm sm:text-base'
								: 'text-lg sm:text-xl'} line-clamp-2 leading-tight font-bold"
						>
							{volume.title}
						</h2>
						{#if viewMode === 'list'}
							<p class="mt-2 line-clamp-2 text-sm text-muted-foreground sm:line-clamp-3">
								{volume.description || strings.books.noDescription}
							</p>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{/if}

	{#if hoveredVolume && hoveredVolumeStats && volumePopupStyle}
		<div
			class="pointer-events-none fixed z-[80] rounded-2xl border border-border/70 bg-popover p-4 text-left text-popover-foreground shadow-2xl ring-1 shadow-black/40 ring-white/5 sm:p-5"
			style="left: {volumePopupStyle.left}px; top: {volumePopupStyle.top}px; width: {volumePopupStyle.width}px"
			role="tooltip"
			aria-hidden="true"
		>
			<div
				class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
			>
				<span>{formatVolumeLabel(hoveredVolume) || 'Том'}</span>
				{#if hoveredVolumeStats.startYear}
					<span class="tracking-normal normal-case">· {hoveredVolumeStats.startYear}</span>
				{/if}
				{#if book?.title}<span class="tracking-normal normal-case">· {book.title}</span>{/if}
			</div>
			<h2 class="mt-1.5 text-xl leading-tight font-bold tracking-tight">{hoveredVolume.title}</h2>
			<div class="mt-4 flex flex-wrap gap-2 text-xs">
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground"
				>
					<BookOpen class="h-3.5 w-3.5 text-primary" />
					Глав: {formatStatNumber(hoveredVolumeStats.chapterCount)}
				</span>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground"
				>
					<Heart class="h-3.5 w-3.5 text-rose-400" />
					Лайков: {formatStatNumber(hoveredVolumeStats.likesCount)}
				</span>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground"
				>
					<Bookmark class="h-3.5 w-3.5 text-warning-400" />
					Закладок: {formatStatNumber(hoveredVolumeStats.bookmarksCount)}
				</span>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground"
				>
					<ImageIcon class="h-3.5 w-3.5 text-fuchsia-400" />
					Иллюстраций: {formatStatNumber(hoveredVolumeStats.illustrationsCount)}
				</span>
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground"
				>
					<Clapperboard class="h-3.5 w-3.5 text-teal-400" />
					Моментов: {formatStatNumber(hoveredVolumeStats.momentsCount)}
				</span>
				{#if volumeDurationLabel(hoveredVolumeStats.durationSeconds)}
					<span
						class="inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-2.5 py-1.5 font-medium text-foreground"
					>
						<Clock class="h-3.5 w-3.5 text-info-400" />
						Длительность: {volumeDurationLabel(hoveredVolumeStats.durationSeconds)}
					</span>
				{/if}
				{#if hoveredVolume.status && VOLUME_STATUS_LABELS[hoveredVolume.status]}
					<span
						class="inline-flex items-center rounded-full border border-border/70 px-2.5 py-1.5 font-medium text-muted-foreground"
					>
						{VOLUME_STATUS_LABELS[hoveredVolume.status]}
					</span>
				{/if}
			</div>
			{#if hoveredVolume.description}
				<p class="mt-3 line-clamp-5 text-sm leading-relaxed text-muted-foreground">
					{hoveredVolume.description}
				</p>
			{/if}
		</div>
	{/if}
	<div class="mt-8">
		<AdSlot placement="book_below_volumes" />
	</div>
</div>
