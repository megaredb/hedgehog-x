<script lang="ts">
	import { page } from '$app/state';
	import { db } from '$lib/features/offline-db';
	import { useDexie } from '$lib/features/offline-db';
	import { BreadcrumbTrail, buildBreadcrumbs, pathnameSegments } from './parts';

	type BreadcrumbPageData = {
		book?: { title?: string | null } | null;
		volume?: { title?: string | null } | null;
	};

	let segments = $derived(pathnameSegments(page.url.pathname));
	const pageData = $derived(page.data as BreadcrumbPageData);
	const pageBookTitle = $derived(pageData.book?.title ?? '');
	const pageVolumeTitle = $derived(pageData.volume?.title ?? '');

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
		buildBreadcrumbs(page.url.pathname, {
			bookTitle: bookQuery.data?.title,
			volumeTitle: volumeQuery.data?.title,
			pageBookTitle,
			pageVolumeTitle
		})
	);
</script>

{#if breadcrumbs.length > 0}
	<BreadcrumbTrail crumbs={breadcrumbs} />
{/if}
