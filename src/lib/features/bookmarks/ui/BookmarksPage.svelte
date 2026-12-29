<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { db, useDexie } from '$lib/features/offline-db';
	import { enrichChapterEntries, useSession, type EnrichedBookmark } from '$lib/features/client';
	import { BookmarkModals } from '$lib/features/bookmarks/model/bookmark-modals.svelte';
	import { playChapter, SharedClipsController } from '$lib/features/services';
	import { Button } from '$lib/shared/ui/button';
	import {
		Empty,
		EmptyContent,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { pageTitle } from '$lib/shared/constants';
	import BookmarkEditorModal from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
	import { resolveReplayBookmarkContexts } from '$lib/features/bookmarks/model/bookmark-broadcast-context';
	import type { BroadcastState } from '$lib/entities/broadcast';
	import { Bookmark } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		BookmarkItemCard,
		BookmarkListSkeleton,
		BookmarkPageHeader,
		BookmarksFilterBar,
		ClipShareErrorModal,
		DEFAULT_BOOKMARK_FILTERS,
		bookmarkBookOptions,
		bookmarkClipTarget,
		bookmarkEditTarget,
		chapterLinkPath,
		chapterLinkQuery,
		filterBookmarks,
		paginateItems,
		totalPagesFor,
		type BookmarkFilters
	} from '$lib/features/bookmarks/ui/bookmark-parts';

	const bookmarksQuery = useDexie(
		async () => {
			const bms = await db.bookmarks.toArray();
			bms.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
			return enrichChapterEntries(bms);
		},
		() => [] as EnrichedBookmark[]
	);

	let broadcastStates = $state<Record<string, BroadcastState>>({});
	const requestedBroadcastStates = new SvelteSet<string>();

	$effect(() => {
		const ids = [
			...new Set(
				bookmarksQuery.data
					.map((item) => item.broadcastId)
					.filter((id): id is string => typeof id === 'string' && Boolean(id))
			)
		];
		for (const id of ids) {
			if (requestedBroadcastStates.has(id)) continue;
			requestedBroadcastStates.add(id);
			void fetch('/api/broadcasts/' + encodeURIComponent(id) + '/state')
				.then(async (response) => (response.ok ? await response.json() : null))
				.then((payload) => {
					const broadcast = payload?.broadcast as (BroadcastState & { kind?: string }) | undefined;
					if (!broadcast || broadcast.kind !== 'published') return;
					broadcastStates = { ...broadcastStates, [id]: broadcast };
				})
				.catch(() => {});
		}
	});

	const bookmarkBroadcastContexts = $derived.by(() => {
		const contexts: Record<
			string,
			ReturnType<typeof resolveReplayBookmarkContexts> extends Map<string, infer T> ? T : never
		> = {};
		for (const [broadcastId, state] of Object.entries(broadcastStates)) {
			const forBroadcast = bookmarksQuery.data.filter((item) => item.broadcastId === broadcastId);
			for (const [bookmarkId, context] of resolveReplayBookmarkContexts(state, forBroadcast)) {
				contexts[bookmarkId] = context;
			}
		}
		return contexts;
	});

	const session = useSession(() => page.data.ssrUser);
	const clipsCtrl = new SharedClipsController();
	const canShareClip = $derived(Boolean(page.data.subscriptionActive || page.data.isAdmin));
	const modals = new BookmarkModals<EnrichedBookmark>(clipsCtrl, bookmarkClipTarget);

	function sharedClipFor(item: EnrichedBookmark) {
		return clipsCtrl.getForTarget(bookmarkClipTarget(item));
	}

	function setClipVisibility(item: EnrichedBookmark, isPublic: boolean) {
		const target = bookmarkClipTarget(item);
		if (target) void clipsCtrl.setVisibility(target, isPublic);
	}

	function handleShareBookmark(item: EnrichedBookmark) {
		const target = bookmarkClipTarget(item);
		if (target) void clipsCtrl.share(target, canShareClip);
	}

	onMount(() => {
		void clipsCtrl.load(Boolean(session.user && canShareClip));
		return () => clipsCtrl.destroy();
	});

	let filters = $state<BookmarkFilters>({ ...DEFAULT_BOOKMARK_FILTERS });
	let currentPage = $state(1);
	let pageSize = $state(10);

	const bookOptions = $derived(bookmarkBookOptions(bookmarksQuery.data));
	const filteredBookmarks = $derived(filterBookmarks(bookmarksQuery.data, filters));
	const totalPages = $derived(totalPagesFor(filteredBookmarks.length, pageSize));
	const paginatedBookmarks = $derived(paginateItems(filteredBookmarks, currentPage, pageSize));

	function resetFilters() {
		filters = { ...DEFAULT_BOOKMARK_FILTERS };
		currentPage = 1;
	}

	$effect(() => {
		void [filters.query, filters.bookId, filters.kind, filters.sort];
		currentPage = 1;
	});
	$effect(() => {
		if (currentPage > totalPages) currentPage = totalPages;
	});

	async function handlePlayBookmark(item: EnrichedBookmark) {
		if (item.broadcastHref) {
			const programTime = bookmarkBroadcastContexts[item.id]?.programTimeSeconds;
			await goto(
				item.broadcastHref +
					'?t=' +
					encodeURIComponent(String(programTime ?? item.timestampSeconds))
			);
			return;
		}
		if (!item.chapter) return;
		const versionId = item.versionId ?? 'default';
		const hasClip =
			item.endTimestampSeconds != null && item.endTimestampSeconds > item.timestampSeconds;
		await playChapter({
			chapterId: item.chapterId,
			versionId,
			position: item.timestampSeconds,
			clipStart: hasClip ? item.timestampSeconds : null,
			clipEnd: hasClip ? item.endTimestampSeconds : null,
			chapter: item.chapter,
			volume: item.volume,
			book: item.book,
			version: item.version
		});
	}

	function openEditModal(item: EnrichedBookmark) {
		modals.bookmarkToEdit = item;
		modals.editTarget = bookmarkEditTarget(
			item,
			bookmarkBroadcastContexts[item.id]?.programContext ?? null
		);
		modals.isEditModalOpen = true;
	}

	function chapterHref(item: EnrichedBookmark): string {
		if (item.broadcastHref) return item.broadcastHref;
		const path = chapterLinkPath(item);
		return path ? resolve(path) + chapterLinkQuery(item) : '#';
	}
</script>

<svelte:head>
	<title>{pageTitle(strings.bookmarks.title)}</title>
	<meta name="description" content={strings.bookmarks.metaDescription} />
</svelte:head>

<div class="layout-content mx-auto max-w-5xl py-6 md:py-10">
	<BookmarkPageHeader title={strings.bookmarks.title} subtitle={strings.bookmarks.subtitle}>
		{#snippet icon()}
			<Bookmark class="h-5 w-5" />
		{/snippet}
	</BookmarkPageHeader>

	{#if bookmarksQuery.isLoading}
		<BookmarkListSkeleton />
	{:else if bookmarksQuery.data.length === 0}
		<div data-guide="bookmarks-empty">
			<Empty>
				<EmptyMedia variant="icon"><Bookmark class="h-8 w-8" aria-hidden="true" /></EmptyMedia>
				<EmptyHeader>
					<EmptyTitle>{strings.bookmarks.emptyTitle}</EmptyTitle>
					<EmptyDescription>{strings.bookmarks.emptyDescription}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		</div>
	{:else}
		<div data-guide="bookmarks-filters">
			<BookmarksFilterBar
				bind:filters
				{bookOptions}
				found={filteredBookmarks.length}
				total={bookmarksQuery.data.length}
				onReset={resetFilters}
			/>
		</div>

		{#if filteredBookmarks.length === 0}
			<Empty>
				<EmptyHeader><EmptyTitle>{strings.bookmarks.noFilterMatches}</EmptyTitle></EmptyHeader>
				<EmptyContent>
					<Button variant="outline" size="sm" onclick={resetFilters}>
						{strings.bookmarks.resetFilters}
					</Button>
				</EmptyContent>
			</Empty>
		{:else}
			<div class="grid gap-3.5">
				{#each paginatedBookmarks as item, i (item.id)}
					{@const shared = sharedClipFor(item)}
					<div id={'bookmark-' + item.id} class="scroll-mt-24">
						<BookmarkItemCard
							{item}
							href={chapterHref(item)}
							programTimeSeconds={bookmarkBroadcastContexts[item.id]?.programTimeSeconds ?? null}
							{shared}
							copied={clipsCtrl.copiedBookmarkId === item.id}
							sharing={clipsCtrl.sharingBookmarkId === item.id}
							eager={i < 2}
							onPlay={() => handlePlayBookmark(item)}
							onShare={() => handleShareBookmark(item)}
							onToggleVisibility={() => {
								if (shared) setClipVisibility(item, !shared.isPublic);
							}}
							onEdit={() => openEditModal(item)}
							onDelete={() => modals.openDelete(item)}
						/>
					</div>
				{/each}
			</div>

			{#if filteredBookmarks.length > 0}
				<PaginationBar
					totalItems={filteredBookmarks.length}
					bind:page={currentPage}
					bind:pageSize
				/>
			{/if}
		{/if}
	{/if}
</div>

<!-- Edit Bookmark Dialog with visual timeline -->
<BookmarkEditorModal
	bind:open={modals.isEditModalOpen}
	mode="edit"
	target={modals.editTarget}
	saving={modals.isSavingEdit}
	onSave={modals.saveEdit}
	onClose={() => modals.closeEdit()}
/>

<!-- Delete Bookmark Confirm Dialog -->
<ConfirmModal
	bind:open={modals.isDeleteModalOpen}
	title={strings.bookmarks.deleteConfirmTitle}
	description={strings.bookmarks.deleteConfirmDescription}
	confirmLabel={strings.common.delete}
	cancelLabel={strings.common.cancel}
	destructive
	onConfirm={modals.confirmDelete}
	onCancel={() => modals.closeDelete()}
/>

<ClipShareErrorModal
	bind:open={clipsCtrl.errorModalOpen}
	needsSub={clipsCtrl.needsSub}
	errorText={clipsCtrl.errorText}
	onClose={() => (clipsCtrl.errorModalOpen = false)}
/>
