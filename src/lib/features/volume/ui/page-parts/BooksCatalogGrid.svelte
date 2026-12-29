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
	import BookItemHoverPreview from './BookItemHoverPreview.svelte';
	import { createBookHoverPreviewController } from './book-hover-preview-controller.svelte';
	import { volumeDurationLabel } from './book-page';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		books: readonly BooksCatalogItem[];
	}

	let { books }: Props = $props();

	const hover = createBookHoverPreviewController<BooksCatalogItem>();
	const hoveredBook = $derived(hover.hovered);
	const previewBook = $derived(hover.mobileItem ?? hoveredBook);
	const hoverMetrics = $derived(
		previewBook
			? [
					{ label: 'Томов', value: previewBook.volumeCount, icon: Layers, tone: 'text-primary' },
					{ label: 'Глав', value: previewBook.chapterCount, icon: BookOpen, tone: 'text-primary' },
					{ label: 'Лайков', value: previewBook.likesCount, icon: Heart, tone: 'text-rose-400' },
					{
						label: 'Закладок',
						value: previewBook.bookmarksCount,
						icon: Bookmark,
						tone: 'text-warning-400'
					},
					{
						label: 'Иллюстраций',
						value: previewBook.illustrationsCount,
						icon: ImageIcon,
						tone: 'text-fuchsia-400'
					},
					{
						label: 'Моментов',
						value: previewBook.momentsCount,
						icon: Clapperboard,
						tone: 'text-teal-400'
					}
				]
			: []
	);
	const hoverDuration = $derived(
		hoveredBook ? volumeDurationLabel(hoveredBook.durationSeconds) : null
	);
</script>

<div class="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]" data-guide="catalog-grid">
	{#each books as book, index (book.id)}
		<BookCardBase
			href={resolve(('/books/' + encodeURIComponent(book.id)) as '/')}
			class="flex flex-col"
			onpointerenter={(event) => hover.showHover(event, book)}
			onpointerleave={hover.handlePointerLeave}
			onpointerdown={(event) => hover.beginPress(event, book)}
			onpointermove={hover.movePress}
			onpointerup={hover.clearLongPress}
			onpointercancel={hover.clearLongPress}
			onclick={hover.handleClick}
			oncontextmenu={hover.handleContextMenu}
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

{#if hoveredBook && hover.placement}
	<BookItemHoverPreview
		itemKey={hoveredBook.id}
		eyebrow={strings.breadcrumbs.book}
		title={hoveredBook.title}
		description={hoveredBook.description}
		metrics={hoverMetrics}
		durationLabel={hoverDuration}
		placement={hover.placement}
		onHoverEnter={hover.cancelHideHover}
		onHoverLeave={hover.scheduleHideHover}
	/>
{/if}

{#if hover.mobileItem}
	<BookItemHoverPreview
		itemKey={hover.mobileItem.id}
		eyebrow={strings.breadcrumbs.book}
		title={hover.mobileItem.title}
		description={hover.mobileItem.description}
		metrics={hoverMetrics}
		durationLabel={hoverDuration}
		drawerOpen
		onDrawerClose={hover.closeMobilePreview}
	/>
{/if}
