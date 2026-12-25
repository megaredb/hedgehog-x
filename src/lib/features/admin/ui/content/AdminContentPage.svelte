<script lang="ts">
	import { adminTitle, adminStrings } from '$lib/shared/constants';
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import type { AdminContentPageData } from '$lib/server/admin-content-page';
	import ContentDialogsHost from '$lib/features/admin/ui/content/ContentDialogsHost.svelte';
	import { BookOpen, Disc3, Image as ImageIcon, Layers, Plus } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Badge } from '$lib/shared/ui/badge';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Tabs, type TabItem } from '$lib/shared/ui/tabs';
	import type { ContentTab } from '$lib/features/admin/ui/content/types';
	import {
		ContentBookStrip,
		ContentChaptersTab,
		ContentIllustrationsTab,
		ContentMediaSettings,
		ContentSearchBar,
		ContentSearchResults,
		ContentVolumeDataTab,
		ContentVolumeHeader,
		ContentVolumeStrip,
		contentPlural,
		CHAPTER_SORTS,
		VOLUME_SORTS,
		groupTracksByChapter,
		nextSortDirection,
		queryChoice
	} from './page-parts';
	import {
		createContentPageActions,
		notifyContentError,
		playContentChapterAudio
	} from './content-page-actions';
	import { ContentDialogController } from './content-dialog-controller.svelte';
	import { createContentSearchController } from './content-search-controller.svelte';

	let { data }: { data: AdminContentPageData } = $props();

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

	const volumeTabItems = $derived<TabItem<ContentTab>[]>([
		{
			value: 'chapters',
			label: adminStrings.contentChaptersLabel,
			icon: Disc3,
			count: selectedVolume?.chapterCount ?? 0
		},
		{
			value: 'illustrations',
			label: adminStrings.contentIllustrationsLabel,
			icon: ImageIcon,
			count: selectedVolume?.illustrationCount ?? 0
		},
		{ value: 'volume', label: adminStrings.contentVolumeTab, icon: Layers }
	]);
	const tracksByChapter = $derived.by(() => groupTracksByChapter(data.tracks));

	const actions = createContentPageActions(() => ({
		url: page.url,
		bookId: selectedBook?.id ?? null,
		volumeId: selectedVolume?.id ?? null,
		tab: activeTab
	}));

	const dialogs = new ContentDialogController({
		getData: () => data,
		navigate: actions.navigate,
		selectBook: (bookId) => selectBook(bookId),
		goToContentHome: actions.goToContentHome
	});

	const search = createContentSearchController({
		getData: () => data,
		getSelection: () => ({
			bookId: selectedBook?.id ?? null,
			volumeId: selectedVolume?.id ?? null,
			tab: activeTab
		}),
		navigate: actions.navigate,
		selectBook: (bookId) => selectBook(bookId),
		openChapter: dialogs.openEditChapter
	});

	function selectBook(bookId: string) {
		dialogs.resetForBookSelection();
		actions.navigate({ book: bookId, tab: 'chapters' });
	}

	function selectVolume(volumeId: string) {
		if (!selectedBook) return;
		dialogs.resetForVolumeSelection();
		actions.navigate({ book: selectedBook.id, volume: volumeId, tab: activeTab });
	}

	function selectTab(tab: ContentTab) {
		actions.navigate({
			book: selectedBook?.id ?? null,
			volume: selectedVolume?.id ?? null,
			tab
		});
	}

	onDestroy(() => {
		search.destroy();
	});
</script>

<svelte:head><title>{adminTitle(adminStrings.contentTitle)}</title></svelte:head>

<div class="space-y-5">
	<PageHeader title={adminStrings.contentTitle}>
		<Badge variant="outline" class="gap-1 font-mono text-[11px]">
			<BookOpen class="h-3 w-3" />
			{data.books.length}
			{contentPlural(data.books.length, adminStrings.contentBookForms)}
		</Badge>
		<Button size="sm" class="gap-1.5" onclick={() => dialogs.openNewBook()}>
			<Plus class="h-4 w-4" />
			{adminStrings.bookNewTitle}
		</Button>
	</PageHeader>

	<ContentMediaSettings
		uploadSettings={data.uploadSettings}
		completionAudio={data.completionAudio}
		mediaSettings={data.mediaSettings}
		mirrors={data.mirrors}
		bookId={selectedBook?.id ?? null}
		volumeId={selectedVolume?.id ?? null}
	/>

	<ContentSearchBar
		value={search.value}
		found={data.search ? data.search.total : null}
		onInput={search.handleInput}
		onSubmit={search.submit}
		onClear={search.clear}
	/>

	{#if data.search}
		<ContentSearchResults
			search={data.search}
			onClear={search.clear}
			onOpenBook={search.openBook}
			onOpenVolume={search.openVolume}
			onOpenChapter={search.openChapter}
			onOpenIllustration={search.openIllustration}
		/>
	{:else if data.books.length === 0}
		<Card class="border-border/50">
			<CardContent class="flex flex-col items-center gap-2 py-16 text-center">
				<BookOpen class="h-9 w-9 text-muted-foreground" />
				<p class="text-sm font-medium">{adminStrings.contentNoBooksYet}</p>
				<p class="max-w-md text-xs text-muted-foreground">
					{adminStrings.contentNoBooksHint}
				</p>
				<Button size="sm" class="mt-2 gap-1.5" onclick={() => dialogs.openNewBook()}>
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
			onEdit={dialogs.openEditBook}
			onOpenCover={(book) => dialogs.openMedia(book.coverUrl, book.title)}
			onNew={dialogs.openNewBook}
			onBookDeleted={(_bookId, wasSelected) => dialogs.handleBookDeleted(wasSelected)}
		/>

		{#if selectedBook}
			<ContentVolumeStrip
				volumes={data.volumes}
				{selectedBook}
				selectedVolumeId={selectedVolume?.id ?? null}
				sort={volumeSort}
				direction={volumeDirection}
				onSortChange={(value) => actions.updateSortQuery({ vsort: value })}
				onToggleDirection={() =>
					actions.updateSortQuery({ vdir: nextSortDirection(volumeDirection) })}
				onNew={dialogs.openNewVolume}
				onSelect={selectVolume}
				onOpenCover={(volume) => dialogs.openMedia(volume.coverUrl, volume.title)}
			/>
		{/if}

		{#if selectedVolume}
			<div class="space-y-4">
				<ContentVolumeHeader
					book={selectedBook}
					volume={selectedVolume}
					onOpenCover={() => dialogs.openMedia(selectedVolume.coverUrl, selectedVolume.title)}
					onEdit={() => selectTab('volume')}
				/>

				<Tabs
					items={volumeTabItems}
					value={activeTab}
					onValueChange={(value) => selectTab(value as ContentTab)}
					ariaLabel="Разделы тома"
				/>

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
						onSortChange={(value) => actions.updateSortQuery({ csort: value, cpage: null })}
						onToggleDirection={() =>
							actions.updateSortQuery({
								cdir: nextSortDirection(chapterDirection),
								cpage: null
							})}
						onPageChange={(nextPage) => actions.goToContentPage('cpage', nextPage)}
						onAdd={() => dialogs.openNewChapter()}
						onImport={() => dialogs.openDriveImport()}
						onEdit={(chapter) => dialogs.openEditChapter(chapter.id)}
						onPlay={(chapter) => playContentChapterAudio(chapter, selectedBook, selectedVolume)}
						onChapterDeleted={dialogs.handleChapterDeleted}
						onError={notifyContentError}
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
						bind:subTab={dialogs.illustrationSubTab}
						bind:bulkPickerOpen={dialogs.illustrationBulkPickerOpen}
						bind:bulkSaving={dialogs.illustrationBulkSaving}
						onPageChange={(nextPage) => actions.goToContentPage('ipage', nextPage)}
						onEdit={(illustration) => dialogs.openEditIllustration(illustration)}
						onDeleted={dialogs.handleIllustrationDeleted}
						onOpenMedia={(illustration) =>
							dialogs.openMedia(
								illustration.imageUrl,
								illustration.caption || adminStrings.contentIllustrationFallback
							)}
					/>
				{:else}
					<ContentVolumeDataTab
						book={selectedBook}
						volume={selectedVolume}
						onSaved={dialogs.handleVolumeInlineSaved}
						onDeleted={dialogs.handleVolumeDeleted}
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
					<Button size="sm" class="mt-2 gap-1.5" onclick={() => dialogs.openNewVolume()}>
						<Plus class="h-4 w-4" />
						{adminStrings.volumeCreateBtn}
					</Button>
				</CardContent>
			</Card>
		{/if}
	{/if}
</div>

<ContentDialogsHost {data} {dialogs} {selectedBook} {selectedVolume} />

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
