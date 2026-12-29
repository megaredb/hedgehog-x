<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { formatVolumeLabel } from '$lib/shared/lib/utils';
	import type { AdminContentPageData } from '$lib/server/admin-content-page';
	import BookDialog from '$lib/features/admin/ui/content/BookDialog.svelte';
	import ChapterDialog from '$lib/features/admin/ui/content/ChapterDialog.svelte';
	import DriveImportDialog from '$lib/features/admin/ui/content/DriveImportDialog.svelte';
	import IllustrationDialog from '$lib/features/admin/ui/content/IllustrationDialog.svelte';
	import MediaLightbox from '$lib/features/admin/ui/content/MediaLightbox.svelte';
	import VolumeCreateDialog from '$lib/features/admin/ui/content/VolumeCreateDialog.svelte';
	import type { ContentDialogController } from './content-dialog-controller.svelte';
	import { notifyContent } from './content-page-actions';
	import { groupTracksByChapter } from './page-parts';
	import type { AdminBook, AdminVolume } from './types';

	let {
		data,
		dialogs,
		selectedBook,
		selectedVolume
	}: {
		data: AdminContentPageData;
		dialogs: ContentDialogController;
		selectedBook: AdminBook | null;
		selectedVolume: AdminVolume | null;
	} = $props();

	const tracksByChapter = $derived.by(() => groupTracksByChapter(data.tracks));
	const chapterDialogChapter = $derived(
		dialogs.chapterDialogId && dialogs.chapterDialogId !== 'new'
			? (data.chapters.find((chapter) => chapter.id === dialogs.chapterDialogId) ?? null)
			: null
	);
	const nextIllustrationSort = $derived(data.nextIllustrationSort);
</script>

{#if dialogs.bookDialog}
	<BookDialog
		book={dialogs.bookDialog.book}
		onClose={dialogs.closeBookDialog}
		onSaved={dialogs.handleBookSaved}
	/>
{/if}

{#if dialogs.volumeDialogOpen && selectedBook}
	<VolumeCreateDialog
		bookId={selectedBook.id}
		bookTitle={selectedBook.title}
		onClose={dialogs.closeVolumeDialog}
		onSaved={dialogs.handleVolumeCreated}
	/>
{/if}

{#if dialogs.chapterDialogId && selectedVolume}
	{#if dialogs.chapterDialogId === 'new' || chapterDialogChapter}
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
			onClose={dialogs.closeChapterDialog}
			onSaved={dialogs.handleChapterSaved}
			onToast={notifyContent}
		/>
	{/if}
{/if}

{#if dialogs.driveImportOpen && selectedVolume}
	<DriveImportDialog
		volumeId={selectedVolume.id}
		volumeTitle={(selectedBook?.title ?? '') + ' · ' + selectedVolume.title}
		existingChapters={data.chapterOptions}
		audioMaxBytes={data.uploadSettings.audioMaxBytes}
		onClose={dialogs.closeDriveImport}
		onImported={async () => {
			await invalidateAll();
		}}
		onToast={notifyContent}
	/>
{/if}

{#if dialogs.illustrationDialog && selectedVolume}
	{@const dialogIllustrationId = dialogs.illustrationDialog.illustration?.id ?? ''}
	<IllustrationDialog
		illustration={dialogs.illustrationDialog.illustration}
		volumeId={selectedVolume.id}
		nextSortOrder={nextIllustrationSort}
		chapters={data.chapterOptions}
		timings={dialogs.illustrationDialog.illustration
			? data.chapterIllustrationTimings
					.filter((timing) => timing.illustrationId === dialogIllustrationId)
					.map((timing) => ({
						chapterId: timing.chapterId,
						showAtSeconds: timing.showAtSeconds
					}))
			: []}
		onClose={dialogs.closeIllustrationDialog}
		onSaved={dialogs.handleIllustrationSaved}
		onToast={notifyContent}
	/>
{/if}

<MediaLightbox
	bind:open={dialogs.mediaOpen}
	src={dialogs.mediaSrc}
	title={dialogs.mediaTitle}
	kind={dialogs.mediaKind}
/>
