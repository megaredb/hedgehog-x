<script lang="ts">
	import {
		BookOpen,
		Bookmark,
		Clapperboard,
		Heart,
		Image as ImageIcon,
		Layers
	} from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import BookCardBase from './BookCardBase.svelte';
	import BookMetricBadges from './BookMetricBadges.svelte';
	import {
		computeVolumePopupPlacement,
		isVolumePopupPointer,
		volumeDurationLabel,
		type VolumePopupPlacement
	} from './book-page';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		books: readonly BooksCatalogItem[];
	}

	let { books }: Props = $props();

	let hoveredBookId = $state<string | null>(null);
	let hoverPlacement = $state<VolumePopupPlacement | null>(null);

	const hoveredBook = $derived(
		hoveredBookId ? (books.find((book) => book.id === hoveredBookId) ?? null) : null
	);
	const hoverMetrics = $derived(
		hoveredBook
			? [
					{ label: 'Томов', value: hoveredBook.volumeCount, icon: Layers, tone: 'text-primary' },
					{ label: 'Глав', value: hoveredBook.chapterCount, icon: BookOpen, tone: 'text-primary' },
					{ label: 'Лайков', value: hoveredBook.likesCount, icon: Heart, tone: 'text-rose-400' },
					{
						label: 'Закладок',
						value: hoveredBook.bookmarksCount,
						icon: Bookmark,
						tone: 'text-warning-400'
					},
					{
						label: 'Иллюстраций',
						value: hoveredBook.illustrationsCount,
						icon: ImageIcon,
						tone: 'text-fuchsia-400'
					},
					{
						label: 'Моментов',
						value: hoveredBook.momentsCount,
						icon: Clapperboard,
						tone: 'text-teal-400'
					}
				]
			: []
	);
	const hoverDuration = $derived(
		hoveredBook ? volumeDurationLabel(hoveredBook.durationSeconds) : null
	);

	function showHover(event: PointerEvent, book: BooksCatalogItem) {
		if (!isVolumePopupPointer(event.pointerType)) return;
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		hoveredBookId = book.id;
		hoverPlacement = computeVolumePopupPlacement(
			target.getBoundingClientRect(),
			window.innerWidth,
			window.innerHeight
		);
	}

	function hideHover() {
		hoveredBookId = null;
		hoverPlacement = null;
	}

	$effect(() => {
		if (hoverPlacement === null) return;
		const close = () => hideHover();
		window.addEventListener('scroll', close, { passive: true, capture: true });
		window.addEventListener('resize', close);
		return () => {
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
		};
	});
</script>

<div class="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
	{#each books as book, index (book.id)}
		<BookCardBase
			href={resolve(('/books/' + encodeURIComponent(book.id)) as '/')}
			class="flex flex-col"
			onpointerenter={(event) => showHover(event, book)}
			onpointerleave={hideHover}
			onpointerdown={hideHover}
		>
			<div class="relative aspect-[16/9] overflow-hidden bg-muted">
				{#if book.coverUrl}
					<BlurhashImage
						src={book.coverUrl}
						blurhash={book.blurhash}
						alt={book.title}
						width={640}
						height={360}
						class="absolute inset-0"
						imgClass="transition-transform duration-300 group-hover:scale-[1.02]"
						loading={index < 2 ? 'eager' : 'lazy'}
						fetchpriority={index === 0 ? 'high' : 'auto'}
					/>
				{:else}
					<div class="flex h-full items-center justify-center text-muted-foreground">
						<BookOpen class="h-10 w-10" />
					</div>
				{/if}
			</div>
			<div class="flex flex-1 items-center p-4">
				<h2 class="line-clamp-1 text-lg font-semibold">{book.title}</h2>
			</div>
		</BookCardBase>
	{/each}
</div>

{#if hoveredBook && hoverPlacement}
	<BookCardBase
		preview
		role="tooltip"
		aria-hidden="true"
		style={`left: ${hoverPlacement.left}px; top: ${hoverPlacement.top}px; width: ${hoverPlacement.width}px`}
	>
		<div
			class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
		>
			<span>{strings.breadcrumbs.book}</span>
		</div>
		<h2 class="mt-1.5 text-xl leading-tight font-bold tracking-tight">{hoveredBook.title}</h2>
		<BookMetricBadges class="mt-4" metrics={hoverMetrics} durationLabel={hoverDuration} />
		{#if hoveredBook.description}
			<p class="mt-3 line-clamp-5 text-sm leading-relaxed text-muted-foreground">
				{hoveredBook.description}
			</p>
		{/if}
	</BookCardBase>
{/if}
