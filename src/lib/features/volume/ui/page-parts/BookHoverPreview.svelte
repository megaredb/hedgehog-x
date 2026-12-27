<script lang="ts">
	import {
		BookOpen,
		Bookmark,
		ChevronDown,
		Clapperboard,
		Heart,
		Image as ImageIcon,
		Layers
	} from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import BookCardBase from './BookCardBase.svelte';
	import BookMetricBadges from './BookMetricBadges.svelte';
	import { volumeDurationLabel, type VolumePopupPlacement } from './book-page';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		book: BooksCatalogItem;
		placement?: VolumePopupPlacement | null;
		drawerOpen?: boolean;
		onDrawerClose?: () => void;
		onHoverEnter?: () => void;
		onHoverLeave?: () => void;
	}

	let {
		book,
		placement = null,
		drawerOpen = false,
		onDrawerClose,
		onHoverEnter,
		onHoverLeave
	}: Props = $props();

	let expanded = $state(false);
	const descriptionId = $props.id();

	$effect(() => {
		// Each new book starts collapsed.
		void book.id;
		expanded = false;
	});

	const metrics = $derived([
		{ label: 'Томов', value: book.volumeCount, icon: Layers, tone: 'text-primary' },
		{ label: 'Глав', value: book.chapterCount, icon: BookOpen, tone: 'text-primary' },
		{ label: 'Лайков', value: book.likesCount, icon: Heart, tone: 'text-rose-400' },
		{ label: 'Закладок', value: book.bookmarksCount, icon: Bookmark, tone: 'text-warning-400' },
		{
			label: 'Иллюстраций',
			value: book.illustrationsCount,
			icon: ImageIcon,
			tone: 'text-fuchsia-400'
		},
		{ label: 'Моментов', value: book.momentsCount, icon: Clapperboard, tone: 'text-teal-400' }
	]);
	const durationLabel = $derived(volumeDurationLabel(book.durationSeconds));
	const label = strings.breadcrumbs.book;
</script>

{#snippet previewContent(showTitle: boolean)}
	<div
		class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
	>
		<span>{label}</span>
	</div>
	{#if showTitle}
		<h2 class="mt-1.5 text-xl leading-tight font-bold tracking-tight">{book.title}</h2>
	{/if}
	<BookMetricBadges class="mt-4" {metrics} {durationLabel} />
	{#if book.description}
		<p
			id={descriptionId}
			class="mt-3 text-sm leading-relaxed text-muted-foreground"
			class:line-clamp-5={!expanded}
		>
			{book.description}
		</p>
		<button
			type="button"
			class="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-expanded={expanded}
			aria-controls={descriptionId}
			onclick={() => (expanded = !expanded)}
		>
			{expanded ? strings.books.previewCollapseDescription : strings.books.previewExpandDescription}
			<ChevronDown
				class="size-3.5 transition-transform {expanded ? 'rotate-180' : ''}"
				aria-hidden="true"
			/>
		</button>
	{/if}
{/snippet}

{#if drawerOpen}
	<BottomDrawer
		open={drawerOpen}
		title={book.title}
		description={label}
		onCloseRequest={onDrawerClose ?? (() => {})}
		onResizeClose={onDrawerClose}
	>
		<div class="pb-1">
			{@render previewContent(false)}
		</div>
	</BottomDrawer>
{:else if placement}
	<BookCardBase
		preview
		role="dialog"
		aria-label={book.title}
		style={`left: ${placement.left}px; top: ${placement.top}px; width: ${placement.width}px`}
		class="pointer-events-auto"
		onpointerenter={() => onHoverEnter?.()}
		onpointerleave={() => onHoverLeave?.()}
	>
		{@render previewContent(true)}
	</BookCardBase>
{/if}
