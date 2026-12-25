<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { db } from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import {
		BREADCRUMB_CHROME_EVENT,
		nextHeaderHidden,
		type BreadcrumbChromeState
	} from '$lib/shared/lib/scroll-visibility';
	import { BreadcrumbTrail, buildBreadcrumbs, pathnameSegments } from './parts';

	type BreadcrumbPageData = {
		book?: { title?: string | null } | null;
		volume?: { title?: string | null } | null;
		broadcast?: { title?: string | null } | null;
		isAdmin?: boolean;
	};

	let segments = $derived(pathnameSegments(page.url.pathname));
	const pageData = $derived(page.data as BreadcrumbPageData);
	const pageBookTitle = $derived(pageData.book?.title ?? '');
	const pageVolumeTitle = $derived(pageData.volume?.title ?? '');
	const pageBroadcastTitle = $derived(pageData.broadcast?.title ?? '');
	const isAdminRoute = $derived(page.url.pathname.startsWith('/admin'));

	let bookId = $derived(segments[0] === 'books' && segments[1] ? segments[1] : null);
	let volumeId = $derived(segments[0] === 'books' && segments[2] ? segments[2] : null);

	const bookQuery = useDexie(
		async () => {
			if (!bookId) return undefined;
			return db.books.get(bookId);
		},
		() => undefined,
		() => [bookId]
	);

	const volumeQuery = useDexie(
		async () => {
			if (!volumeId) return undefined;
			return db.volumes.get(volumeId);
		},
		() => undefined,
		() => [volumeId]
	);

	let breadcrumbs = $derived(
		buildBreadcrumbs(
			page.url.pathname,
			{
				bookTitle: bookQuery.data?.title,
				volumeTitle: volumeQuery.data?.title,
				pageBookTitle,
				pageVolumeTitle,
				broadcastTitle: pageBroadcastTitle
			},
			{ canViewAdmin: pageData.isAdmin === true }
		)
	);

	let breadcrumbHidden = $state(false);
	let breadcrumbElevated = $state(false);
	let headerOffset = $state(0);
	let trailElement = $state<HTMLElement | null>(null);

	onMount(() => {
		let lastScrollY = window.scrollY;
		const onScroll = (event: Event) => {
			const target = event.target;
			const isPageScroller =
				target === null ||
				target === document ||
				target === document.documentElement ||
				target === document.body ||
				(target instanceof HTMLElement && target.hasAttribute('data-page-scroller'));
			if (!isPageScroller) return;

			const nextY =
				target instanceof HTMLElement
					? target.scrollTop
					: (document.scrollingElement?.scrollTop ?? 0);
			const delta = nextY - lastScrollY;
			lastScrollY = nextY;
			breadcrumbHidden = nextHeaderHidden({
				pathname: page.url.pathname,
				scrollTop: nextY,
				delta,
				hidden: breadcrumbHidden
			});
			breadcrumbElevated = nextY > 10;
		};

		onScroll(new Event('scroll'));
		window.addEventListener('scroll', onScroll, { passive: true, capture: true });

		const header = document.querySelector<HTMLElement>('[data-app-mobile-header]');
		const syncHeaderOffset = () => {
			headerOffset = header?.offsetHeight ?? 0;
		};
		syncHeaderOffset();
		const resizeObserver =
			header && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncHeaderOffset) : null;
		if (header) resizeObserver?.observe(header);
		window.addEventListener('resize', syncHeaderOffset);

		return () => {
			window.removeEventListener('scroll', onScroll, { capture: true });
			window.removeEventListener('resize', syncHeaderOffset);
			resizeObserver?.disconnect();
		};
	});

	$effect(() => {
		const detail: BreadcrumbChromeState = {
			hidden: breadcrumbHidden,
			top: headerOffset,
			height: trailElement?.offsetHeight ?? 0,
			elevated: breadcrumbElevated
		};
		window.dispatchEvent(
			new CustomEvent<BreadcrumbChromeState>(BREADCRUMB_CHROME_EVENT, { detail })
		);
	});
</script>

{#if breadcrumbs.length > 0}
	<BreadcrumbTrail
		crumbs={breadcrumbs}
		hidden={breadcrumbHidden}
		elevated={breadcrumbElevated && !isAdminRoute}
		topOffset={headerOffset}
		bind:element={trailElement}
	/>
{/if}
