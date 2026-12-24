<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle, adminStrings } from '$lib/shared/constants';
	import { goto, invalidateAll } from '$app/navigation';
	import { onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import type { AdminContentPageData } from '$lib/server/admin-content-page';
	import BookDialog from '$lib/features/admin/ui/content/BookDialog.svelte';
	import ChapterDialog from '$lib/features/admin/ui/content/ChapterDialog.svelte';
	import DriveImportDialog from '$lib/features/admin/ui/content/DriveImportDialog.svelte';
	import IllustrationDialog from '$lib/features/admin/ui/content/IllustrationDialog.svelte';
	import MediaLightbox from '$lib/features/admin/ui/content/MediaLightbox.svelte';
	import VolumeCreateDialog from '$lib/features/admin/ui/content/VolumeCreateDialog.svelte';
	import { formatVolumeLabel, preserveScroll } from '$lib/shared/lib/utils';
	import { audioStore } from '$lib/features/audio-player';
	import { BookOpen, Layers, Plus } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { buildPaginationHref } from '$lib/shared/ui/pagination';
	import type {
		AdminBook,
		AdminChapter,
		AdminIllustration,
		ContentIntent,
		ContentTab
	} from '$lib/features/admin/ui/content/types';
	import {
		ContentBookStrip,
		ContentChaptersTab,
		ContentIllustrationsTab,
		ContentMediaSettings,
		ContentPageHeader,
		ContentSearchBar,
		ContentSearchResults,
		ContentVolumeDataTab,
		ContentVolumeHeader,
		ContentVolumeStrip,
		ContentVolumeTabs,
		CHAPTER_SORTS,
		VOLUME_SORTS,
		buildContentNavigationSearch,
		buildSortSearch,
		groupTracksByChapter,
		nextSortDirection,
		queryChoice
	} from './page-parts';

	let { data }: { data: AdminContentPageData } = $props();

	let illustrationSubTab = $state<'gallery' | 'timeline'>('gallery');
	let illustrationBulkPickerOpen = $state(false);
	let illustrationBulkSaving = $state(false);
	let bookDialog = $state<{ book: AdminBook | null } | null>(null);
	let volumeDialogOpen = $state(false);
	let chapterDialogId = $state<string | 'new' | null>(null);
	let driveImportOpen = $state(false);
	let illustrationDialog = $state<{ illustration: AdminIllustration | null } | null>(null);
	let searchValue = $derived(data.q ?? '');
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	let mediaOpen = $state(false);
	let mediaSrc = $state<string | null>(null);
	let mediaTitle = $state<string>(adminStrings.mediaLightboxTitle);
	let mediaKind = $state<'image' | 'video'>('image');

	// Sort state is read from the URL, so browser back/forward and reloads always
	// match the server query that ordered and paginated the rows.
	const volumeSort = $derived(queryChoice(page.url.searchParams, 'vsort', VOLUME_SORTS, 'number'));
	const volumeDirection = $derived(
		queryChoice(page.url.searchParams, 'vdir', ['asc', 'desc'] as const, 'asc')
	);
	const chapterSort = $derived(
		queryChoice(page.url.searchParams, 'csort', CHAPTER_SORTS, 'number')
	);
	const chapterDirection = $derived(
		queryChoice(page.url.searchParams, 'cdir', ['asc', 'desc'] as const, 'asc')
	);

	const selectedBook = $derived(data.selectedBook);
	const selectedVolume = $derived(data.selectedVolume);
	const activeTab = $derived(data.tab);
	const tracksByChapter = $derived.by(() => groupTracksByChapter(data.tracks));
	const chapterDialogChapter = $derived(
		chapterDialogId && chapterDialogId !== 'new'
			? (data.chapters.find((chapter) => chapter.id === chapterDialogId) ?? null)
			: null
	);
	const nextIllustrationSort = $derived(data.nextIllustrationSort);

	function openMedia(
		src: string | null | undefined,
		title: string,
		kind: 'image' | 'video' = 'image'
	) {
		if (!src) return;
		mediaSrc = src;
		mediaTitle = title;
		mediaKind = kind;
		mediaOpen = true;
	}

	function updateSortQuery(values: Record<string, string | null>): void {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/content') + buildSortSearch(page.url, values), {
			noScroll: true,
			keepFocus: true
		});
	}

	function goToContentPage(param: 'cpage' | 'ipage', nextPage: number): void {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(buildPaginationHref(resolve('/admin/content'), page.url, nextPage, param), {
			noScroll: true,
			keepFocus: true
		});
	}

	function navigate(params: {
		book?: string | null;
		volume?: string | null;
		tab?: ContentTab | null;
		edit?: string | null;
		chapter?: string | null;
		new?: ContentIntent | null;
		q?: string | null;
	}) {
		const search = buildContentNavigationSearch(page.url, params, {
			bookId: selectedBook?.id ?? null,
			volumeId: selectedVolume?.id ?? null
		});
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/content') + search, { noScroll: true, keepFocus: true });
	}

	function selectBook(bookId: string) {
		bookDialog = null;
		volumeDialogOpen = false;
		chapterDialogId = null;
		illustrationDialog = null;
		navigate({ book: bookId, tab: 'chapters' });
	}

	function selectVolume(volumeId: string) {
		if (!selectedBook) return;
		chapterDialogId = null;
		illustrationDialog = null;
		navigate({ book: selectedBook.id, volume: volumeId, tab: activeTab });
	}

	function selectTab(tab: ContentTab) {
		navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab
		});
	}

	function handleSearchInput(value: string) {
		searchValue = value;
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => applySearch(value), 320);
	}

	function submitSearch() {
		clearTimeout(searchTimer);
		applySearch(searchValue);
	}

	function applySearch(value: string) {
		const query = value.trim();
		if (query === (data.q ?? '')) return;
		navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab: activeTab,
			q: query || null
		});
	}

	function clearSearch() {
		clearTimeout(searchTimer);
		searchValue = '';
		navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab: activeTab
		});
	}

	function openSearchBook(bookId: string) {
		selectBook(bookId);
	}

	function openSearchVolume(bookId: string, volumeId: string) {
		navigate({ book: bookId, volume: volumeId, tab: 'chapters' });
	}

	function openSearchChapter(bookId: string, volumeId: string, chapterId: string) {
		chapterDialogId = chapterId;
		navigate({ book: bookId, volume: volumeId, tab: 'chapters' });
	}

	function openSearchIllustration(bookId: string, volumeId: string) {
		navigate({ book: bookId, volume: volumeId, tab: 'illustrations' });
	}

	function notify(kind: 'success' | 'error', text: string) {
		if (kind === 'error') adminToast.error(text);
		else adminToast.success(text);
	}

	function notifyError(message: string) {
		adminToast.error(message);
	}

	function handleBookSaved(bookId: string) {
		const wasCreating = !bookDialog?.book;
		bookDialog = null;
		notify('success', wasCreating ? adminStrings.contentBookCreated : adminStrings.bookSaved);
		if (wasCreating && bookId) selectBook(bookId);
	}

	function handleBookDeleted(wasSelected: boolean) {
		notify('success', adminStrings.contentBookDeleted);
		if (wasSelected) void goto(resolve('/admin/content'));
	}

	function handleVolumeCreated(volumeId: string) {
		volumeDialogOpen = false;
		notify('success', adminStrings.contentVolumeCreated);
		if (selectedBook) {
			navigate({ book: selectedBook.id, volume: volumeId, tab: 'chapters' });
		}
	}

	function handleVolumeInlineSaved() {
		notify('success', adminStrings.volumeSaved);
	}

	function handleVolumeDeleted() {
		notify('success', adminStrings.contentVolumeDeleted);
		if (selectedBook) navigate({ book: selectedBook.id, tab: 'volume' });
	}

	function handleChapterDeleted(chapterId: string) {
		notify('success', adminStrings.contentChapterDeleted);
		if (chapterDialogId === chapterId) chapterDialogId = null;
	}

	function handleIllustrationDeleted(illustrationId: string) {
		notify('success', adminStrings.contentIllustrationDeleted);
		if (illustrationDialog?.illustration?.id === illustrationId) illustrationDialog = null;
	}

	function handleChapterSaved() {
		chapterDialogId = null;
	}

	function handleIllustrationSaved() {
		illustrationDialog = null;
	}

	/** Autosave in dialogs skips page invalidation; refresh once, without scrolling. */
	async function refreshKeepingScroll() {
		await preserveScroll(() => invalidateAll());
	}

	function closeIllustrationDialog() {
		illustrationDialog = null;
		void refreshKeepingScroll();
	}

	function playChapterAudio(chapter: AdminChapter) {
		if (!chapter.audioUrl) return;
		audioStore.setQueueAndPlay(
			[
				{
					id: chapter.id,
					url: chapter.audioUrl,
					title: chapter.title,
					duration: chapter.durationSeconds,
					versionId: 'default',
					artwork: selectedVolume?.coverUrl ?? undefined,
					album: selectedVolume?.title ?? undefined,
					volumeId: selectedVolume?.id,
					bookId: selectedBook?.id
				}
			],
			0
		);
	}

	// URL-driven dialogs react to the id in page data, not to the first mount:
	// browser back/forward between ?edit=/?chapter=/?new= entries must re-open
	// (or clear) them. A handled marker keeps invalidateAll after an autosave
	// from re-opening a dialog the admin just closed.
	let handledEditBookId: string | null = null;
	let handledOpenChapterId: string | null = null;
	let handledEditIllustrationId: string | null = null;
	let handledIntent: ContentIntent | null = null;

	$effect(() => {
		const id = data.editBookId;
		if (!id) {
			handledEditBookId = null;
			return;
		}
		if (handledEditBookId === id) return;
		handledEditBookId = id;
		bookDialog = {
			book: untrack(() => data.books.find((book) => book.id === id) ?? null)
		};
	});

	$effect(() => {
		const id = data.openChapterId;
		if (!id) {
			handledOpenChapterId = null;
			return;
		}
		if (handledOpenChapterId === id) return;
		handledOpenChapterId = id;
		chapterDialogId = id;
	});

	$effect(() => {
		const id = data.editIllustrationId;
		if (!id) {
			handledEditIllustrationId = null;
			return;
		}
		if (handledEditIllustrationId === id) return;
		handledEditIllustrationId = id;
		illustrationDialog = {
			illustration:
				untrack(() => data.illustrations.find((illustration) => illustration.id === id)) ?? null
		};
	});

	$effect(() => {
		const intent = data.intent;
		if (!intent) {
			handledIntent = null;
			return;
		}
		if (handledIntent === intent) return;
		handledIntent = intent;
		if (intent === 'book') bookDialog = { book: null };
		else if (intent === 'volume' && untrack(() => data.selectedBook)) volumeDialogOpen = true;
		else if (intent === 'chapter' && untrack(() => data.selectedVolume)) chapterDialogId = 'new';
		else if (intent === 'illustration' && untrack(() => data.selectedVolume)) {
			illustrationBulkPickerOpen = true;
		}
	});

	onDestroy(() => {
		clearTimeout(searchTimer);
	});
</script>

<svelte:head><title>{adminTitle(adminStrings.contentTitle)}</title></svelte:head>

<div class="space-y-5">
	<ContentPageHeader
		bookCount={data.books.length}
		onNewBook={() => (bookDialog = { book: null })}
	/>

	<ContentMediaSettings
		uploadSettings={data.uploadSettings}
		completionAudio={data.completionAudio}
		mediaSettings={data.mediaSettings}
		mirrors={data.mirrors}
		bookId={selectedBook?.id ?? null}
		volumeId={selectedVolume?.id ?? null}
	/>

	<ContentSearchBar
		value={searchValue}
		found={data.search ? data.search.total : null}
		onInput={handleSearchInput}
		onSubmit={submitSearch}
		onClear={clearSearch}
	/>

	{#if data.search}
		<ContentSearchResults
			search={data.search}
			onClear={clearSearch}
			onOpenBook={openSearchBook}
			onOpenVolume={openSearchVolume}
			onOpenChapter={openSearchChapter}
			onOpenIllustration={openSearchIllustration}
		/>
	{:else if data.books.length === 0}
		<Card class="border-border/50">
			<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
				<BookOpen class="h-9 w-9 text-muted-foreground" />
				<p class="text-sm font-medium">{adminStrings.contentNoBooksYet}</p>
				<p class="max-w-md text-xs text-muted-foreground">
					{adminStrings.contentNoBooksHint}
				</p>
				<Button size="sm" class="mt-2 gap-1.5" onclick={() => (bookDialog = { book: null })}>
					<Plus class="h-4 w-4" />
					{adminStrings.bookCreateBtn}
				</Button>
			</CardContent>
		</Card>
	{:else}
		<ContentBookStrip
			books={data.books}
			selectedBookId={selectedBook?.id ?? null}
			onSelect={selectBook}
			onEdit={(book) => (bookDialog = { book })}
			onOpenCover={(book) => openMedia(book.coverUrl, book.title)}
			onNew={() => (bookDialog = { book: null })}
			onBookDeleted={(_bookId, wasSelected) => handleBookDeleted(wasSelected)}
		/>

		{#if selectedBook}
			<ContentVolumeStrip
				volumes={data.volumes}
				{selectedBook}
				selectedVolumeId={selectedVolume?.id ?? null}
				sort={volumeSort}
				direction={volumeDirection}
				onSortChange={(value) => updateSortQuery({ vsort: value })}
				onToggleDirection={() => updateSortQuery({ vdir: nextSortDirection(volumeDirection) })}
				onNew={() => (volumeDialogOpen = true)}
				onSelect={selectVolume}
				onOpenCover={(volume) => openMedia(volume.coverUrl, volume.title)}
			/>
		{/if}

		{#if selectedVolume}
			<div class="space-y-4">
				<ContentVolumeHeader
					book={selectedBook}
					volume={selectedVolume}
					onOpenCover={() => openMedia(selectedVolume.coverUrl, selectedVolume.title)}
					onEdit={() => selectTab('volume')}
				/>

				<ContentVolumeTabs volume={selectedVolume} {activeTab} onSelect={selectTab} />

				{#if activeTab === 'chapters'}
					<ContentChaptersTab
						volume={selectedVolume}
						book={selectedBook}
						chapters={data.chapters}
						{tracksByChapter}
						totalDuration={data.totalDuration}
						sort={chapterSort}
						direction={chapterDirection}
						pagination={data.chapterPagination}
						onSortChange={(value) => updateSortQuery({ csort: value, cpage: null })}
						onToggleDirection={() =>
							updateSortQuery({
								cdir: nextSortDirection(chapterDirection),
								cpage: null
							})}
						onPageChange={(nextPage) => goToContentPage('cpage', nextPage)}
						onAdd={() => (chapterDialogId = 'new')}
						onImport={() => (driveImportOpen = true)}
						onEdit={(chapter) => (chapterDialogId = chapter.id)}
						onPlay={playChapterAudio}
						onChapterDeleted={handleChapterDeleted}
						onError={notifyError}
					/>
				{:else if activeTab === 'illustrations'}
					<ContentIllustrationsTab
						volume={selectedVolume}
						bookId={selectedBook?.id ?? null}
						illustrations={data.illustrations}
						chapterIllustrationTimings={data.chapterIllustrationTimings}
						chapterOptions={data.chapterOptions}
						audioVersions={data.audioVersions}
						allVolumeTracks={data.allVolumeTracks ?? []}
						chapterMoments={data.chapterMoments ?? []}
						pagination={data.illustrationPagination}
						bind:subTab={illustrationSubTab}
						bind:bulkPickerOpen={illustrationBulkPickerOpen}
						bind:bulkSaving={illustrationBulkSaving}
						onPageChange={(nextPage) => goToContentPage('ipage', nextPage)}
						onEdit={(illustration) => (illustrationDialog = { illustration })}
						onDeleted={handleIllustrationDeleted}
						onOpenMedia={(illustration) =>
							openMedia(
								illustration.imageUrl,
								illustration.caption || adminStrings.contentIllustrationFallback
							)}
					/>
				{:else}
					<ContentVolumeDataTab
						book={selectedBook}
						volume={selectedVolume}
						onSaved={handleVolumeInlineSaved}
						onDeleted={handleVolumeDeleted}
					/>
				{/if}
			</div>
		{:else if selectedBook && data.volumes.length > 0}
			<Card class="border-border/50">
				<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
					<Layers class="h-9 w-9 text-muted-foreground" />
					<p class="text-sm font-medium">{adminStrings.contentSelectVolumeTitle}</p>
					<p class="max-w-sm text-xs text-muted-foreground">
						{adminStrings.contentSelectVolumeHintPrefix}{selectedBook.title}{adminStrings.contentSelectVolumeHintSuffix}
					</p>
					<Button size="sm" class="mt-2 gap-1.5" onclick={() => (volumeDialogOpen = true)}>
						<Plus class="h-4 w-4" />
						{adminStrings.volumeCreateBtn}
					</Button>
				</CardContent>
			</Card>
		{/if}
	{/if}
</div>

{#if bookDialog}
	<BookDialog
		book={bookDialog.book}
		onClose={() => (bookDialog = null)}
		onSaved={handleBookSaved}
	/>
{/if}

{#if volumeDialogOpen && selectedBook}
	<VolumeCreateDialog
		bookId={selectedBook.id}
		bookTitle={selectedBook.title}
		onClose={() => (volumeDialogOpen = false)}
		onSaved={handleVolumeCreated}
	/>
{/if}

{#if chapterDialogId && selectedVolume}
	{#if chapterDialogId === 'new' || chapterDialogChapter}
		{@const selectedVolumeLabel = formatVolumeLabel(selectedVolume)}
		<ChapterDialog
			chapter={chapterDialogChapter}
			bookId={selectedBook?.id ?? ''}
			bookTitle={selectedBook?.title ?? ''}
			volumeId={selectedVolume.id}
			volumeLabel={selectedVolumeLabel}
			volumeName={selectedVolume.title}
			volumeTitle={(selectedBook?.title ?? '') + ' · ' + selectedVolumeLabel}
			tracks={chapterDialogChapter ? (tracksByChapter[chapterDialogChapter.id] ?? []) : []}
			audioVersions={data.audioVersions}
			chapters={data.chapterOptions}
			onClose={() => (chapterDialogId = null)}
			onSaved={handleChapterSaved}
			onToast={notify}
		/>
	{/if}
{/if}

{#if driveImportOpen && selectedVolume}
	<DriveImportDialog
		volumeId={selectedVolume.id}
		volumeTitle={(selectedBook?.title ?? '') + ' · ' + selectedVolume.title}
		existingChapters={data.chapterOptions}
		audioMaxBytes={data.uploadSettings.audioMaxBytes}
		onClose={() => (driveImportOpen = false)}
		onImported={async () => {
			await invalidateAll();
		}}
		onToast={notify}
	/>
{/if}

{#if illustrationDialog && selectedVolume}
	{@const dialogIllustrationId = illustrationDialog.illustration?.id ?? ''}
	<IllustrationDialog
		illustration={illustrationDialog.illustration}
		volumeId={selectedVolume.id}
		nextSortOrder={nextIllustrationSort}
		chapters={data.chapterOptions}
		timings={illustrationDialog.illustration
			? data.chapterIllustrationTimings
					.filter((timing) => timing.illustrationId === dialogIllustrationId)
					.map((timing) => ({
						chapterId: timing.chapterId,
						showAtSeconds: timing.showAtSeconds
					}))
			: []}
		onClose={closeIllustrationDialog}
		onSaved={handleIllustrationSaved}
		onToast={notify}
	/>
{/if}

<MediaLightbox bind:open={mediaOpen} src={mediaSrc} title={mediaTitle} kind={mediaKind} />

<style>
	/* The admin layout hides horizontal scrollbars by default; the volume strip opts
	   back in so long book lists remain scrollable with a visible thumb. */
	@supports not selector(::-webkit-scrollbar) {
		:global(.admin-root .admin-scrollbar-visible) {
			scrollbar-width: thin;
			scrollbar-color: color-mix(in oklch, var(--color-muted-foreground) 40%, transparent)
				transparent;
		}
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar) {
		display: block;
		height: 8px;
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar-track) {
		border-radius: 9999px;
		background: color-mix(in oklch, var(--muted) 60%, transparent);
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar-thumb) {
		border-radius: 9999px;
		background: color-mix(in oklch, var(--color-muted-foreground) 40%, transparent);
	}

	:global(.admin-root .admin-scrollbar-visible::-webkit-scrollbar-thumb:hover) {
		background: color-mix(in oklch, var(--color-muted-foreground) 60%, transparent);
	}
</style>
