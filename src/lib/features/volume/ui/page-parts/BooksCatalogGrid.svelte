<script lang="ts">
	import { BookOpen } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import BookCardBase from './BookCardBase.svelte';
	import BookHoverPreview from './BookHoverPreview.svelte';
	import {
		computeVolumePopupPlacement,
		isVolumePopupPointer,
		type VolumePopupPlacement
	} from './book-page';
	import type { BooksCatalogItem } from './books-page';

	interface Props {
		books: readonly BooksCatalogItem[];
	}

	let { books }: Props = $props();

	let hoveredBookId = $state<string | null>(null);
	let hoverPlacement = $state<VolumePopupPlacement | null>(null);
	let mobilePreviewBook = $state<BooksCatalogItem | null>(null);
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	let longPressTimer: ReturnType<typeof setTimeout> | undefined;
	let longPressOrigin: { x: number; y: number } | null = null;
	let suppressClick = false;

	const hoveredBook = $derived(
		hoveredBookId ? (books.find((book) => book.id === hoveredBookId) ?? null) : null
	);
	const LONG_PRESS_MS = 550;

	function clearHideTimer() {
		if (hideTimer !== undefined) clearTimeout(hideTimer);
		hideTimer = undefined;
	}

	function showHover(event: PointerEvent, book: BooksCatalogItem) {
		if (!isVolumePopupPointer(event.pointerType)) return;
		clearHideTimer();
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
		clearHideTimer();
		hoveredBookId = null;
		hoverPlacement = null;
	}

	/** Небольшая задержка позволяет перевести курсор с карточки на preview и нажать «развернуть». */
	function scheduleHideHover() {
		clearHideTimer();
		hideTimer = setTimeout(hideHover, 180);
	}

	function cancelHideHover() {
		clearHideTimer();
	}

	function clearLongPress() {
		if (longPressTimer !== undefined) clearTimeout(longPressTimer);
		longPressTimer = undefined;
		longPressOrigin = null;
	}

	function beginPress(event: PointerEvent, book: BooksCatalogItem) {
		if (isVolumePopupPointer(event.pointerType)) {
			hideHover();
			return;
		}
		if (!event.isPrimary || event.button !== 0) return;
		clearLongPress();
		longPressOrigin = { x: event.clientX, y: event.clientY };
		longPressTimer = setTimeout(() => {
			longPressTimer = undefined;
			longPressOrigin = null;
			hideHover();
			suppressClick = true;
			mobilePreviewBook = book;
			setTimeout(() => {
				suppressClick = false;
			}, 1500);
		}, LONG_PRESS_MS);
	}

	function movePress(event: PointerEvent) {
		if (!longPressOrigin) return;
		if (Math.hypot(event.clientX - longPressOrigin.x, event.clientY - longPressOrigin.y) > 10) {
			clearLongPress();
		}
	}

	function handlePointerLeave(event: PointerEvent) {
		if (isVolumePopupPointer(event.pointerType)) scheduleHideHover();
		else clearLongPress();
	}

	function handleClick(event: MouseEvent) {
		if (!suppressClick) return;
		event.preventDefault();
		event.stopPropagation();
		suppressClick = false;
	}

	function handleContextMenu(event: MouseEvent) {
		if (window.matchMedia('(pointer: coarse)').matches) event.preventDefault();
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

	$effect(() => {
		return () => {
			clearHideTimer();
			clearLongPress();
		};
	});
</script>

<div class="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
	{#each books as book, index (book.id)}
		<BookCardBase
			href={resolve(('/books/' + encodeURIComponent(book.id)) as '/')}
			class="flex flex-col"
			onpointerenter={(event) => showHover(event, book)}
			onpointerleave={handlePointerLeave}
			onpointerdown={(event) => beginPress(event, book)}
			onpointermove={movePress}
			onpointerup={clearLongPress}
			onpointercancel={clearLongPress}
			onclick={handleClick}
			oncontextmenu={handleContextMenu}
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
	{#key hoveredBook.id}
		<BookHoverPreview
			book={hoveredBook}
			placement={hoverPlacement}
			onHoverEnter={cancelHideHover}
			onHoverLeave={scheduleHideHover}
		/>
	{/key}
{/if}

{#if mobilePreviewBook}
	<BookHoverPreview
		book={mobilePreviewBook}
		drawerOpen
		onDrawerClose={() => (mobilePreviewBook = null)}
	/>
{/if}
