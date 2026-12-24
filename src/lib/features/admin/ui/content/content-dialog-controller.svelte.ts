import { untrack } from 'svelte';
import { adminStrings } from '$lib/shared/constants';
import type { AdminContentPageData } from '$lib/server/admin-content-page';
import type { ContentNavigationParams } from './page-parts';
import type { AdminBook, AdminIllustration } from './types';
import { notifyContent, refreshContentKeepingScroll } from './content-page-actions';

export interface ContentDialogControllerDeps {
	getData: () => AdminContentPageData;
	navigate: (params: ContentNavigationParams) => void;
	selectBook: (bookId: string) => void;
	goToContentHome: () => void;
}

/**
 * Dialog, lightbox and illustration bulk-edit state of the admin content page.
 * URL-driven dialogs react to the id in page data, not to the first mount:
 * browser back/forward between ?edit=/?chapter=/?new= entries must re-open
 * (or clear) them. A handled marker keeps invalidateAll after an autosave
 * from re-opening a dialog the admin just closed.
 */
export class ContentDialogController {
	bookDialog = $state<{ book: AdminBook | null } | null>(null);
	volumeDialogOpen = $state(false);
	chapterDialogId = $state<string | 'new' | null>(null);
	driveImportOpen = $state(false);
	illustrationDialog = $state<{ illustration: AdminIllustration | null } | null>(null);
	illustrationSubTab = $state<'gallery' | 'timeline'>('gallery');
	illustrationBulkPickerOpen = $state(false);
	illustrationBulkSaving = $state(false);
	mediaOpen = $state(false);
	mediaSrc = $state<string | null>(null);
	mediaTitle = $state<string>(adminStrings.mediaLightboxTitle);
	mediaKind = $state<'image' | 'video'>('image');

	private handledEditBookId: string | null = null;
	private handledOpenChapterId: string | null = null;
	private handledEditIllustrationId: string | null = null;
	private handledIntent: AdminContentPageData['intent'] = null;

	constructor(private readonly deps: ContentDialogControllerDeps) {
		$effect(() => {
			const id = this.deps.getData().editBookId;
			if (!id) {
				this.handledEditBookId = null;
				return;
			}
			if (this.handledEditBookId === id) return;
			this.handledEditBookId = id;
			this.bookDialog = {
				book: untrack(() => this.deps.getData().books.find((book) => book.id === id) ?? null)
			};
		});

		$effect(() => {
			const id = this.deps.getData().openChapterId;
			if (!id) {
				this.handledOpenChapterId = null;
				return;
			}
			if (this.handledOpenChapterId === id) return;
			this.handledOpenChapterId = id;
			this.chapterDialogId = id;
		});

		$effect(() => {
			const id = this.deps.getData().editIllustrationId;
			if (!id) {
				this.handledEditIllustrationId = null;
				return;
			}
			if (this.handledEditIllustrationId === id) return;
			this.handledEditIllustrationId = id;
			this.illustrationDialog = {
				illustration: untrack(
					() =>
						this.deps.getData().illustrations.find((illustration) => illustration.id === id) ?? null
				)
			};
		});

		$effect(() => {
			const intent = this.deps.getData().intent;
			if (!intent) {
				this.handledIntent = null;
				return;
			}
			if (this.handledIntent === intent) return;
			this.handledIntent = intent;
			if (intent === 'book') this.bookDialog = { book: null };
			else if (intent === 'volume' && untrack(() => this.deps.getData().selectedBook)) {
				this.volumeDialogOpen = true;
			} else if (intent === 'chapter' && untrack(() => this.deps.getData().selectedVolume)) {
				this.chapterDialogId = 'new';
			} else if (intent === 'illustration' && untrack(() => this.deps.getData().selectedVolume)) {
				this.illustrationBulkPickerOpen = true;
			}
		});
	}

	openNewBook = () => {
		this.bookDialog = { book: null };
	};

	openEditBook = (book: AdminBook) => {
		this.bookDialog = { book };
	};

	closeBookDialog = () => {
		this.bookDialog = null;
	};

	openNewVolume = () => {
		this.volumeDialogOpen = true;
	};

	closeVolumeDialog = () => {
		this.volumeDialogOpen = false;
	};

	openNewChapter = () => {
		this.chapterDialogId = 'new';
	};

	openEditChapter = (chapterId: string) => {
		this.chapterDialogId = chapterId;
	};

	closeChapterDialog = () => {
		this.chapterDialogId = null;
	};

	openDriveImport = () => {
		this.driveImportOpen = true;
	};

	closeDriveImport = () => {
		this.driveImportOpen = false;
	};

	openEditIllustration = (illustration: AdminIllustration) => {
		this.illustrationDialog = { illustration };
	};

	handleChapterSaved = () => {
		this.chapterDialogId = null;
	};

	handleIllustrationSaved = () => {
		this.illustrationDialog = null;
	};

	closeIllustrationDialog = () => {
		this.illustrationDialog = null;
		void refreshContentKeepingScroll();
	};

	openMedia = (
		src: string | null | undefined,
		title: string,
		kind: 'image' | 'video' = 'image'
	) => {
		if (!src) return;
		this.mediaSrc = src;
		this.mediaTitle = title;
		this.mediaKind = kind;
		this.mediaOpen = true;
	};

	handleBookSaved = (bookId: string) => {
		const wasCreating = !this.bookDialog?.book;
		this.bookDialog = null;
		notifyContent(
			'success',
			wasCreating ? adminStrings.contentBookCreated : adminStrings.bookSaved
		);
		if (wasCreating && bookId) this.deps.selectBook(bookId);
	};

	handleBookDeleted = (wasSelected: boolean) => {
		notifyContent('success', adminStrings.contentBookDeleted);
		if (wasSelected) this.deps.goToContentHome();
	};

	handleVolumeCreated = (volumeId: string) => {
		this.volumeDialogOpen = false;
		notifyContent('success', adminStrings.contentVolumeCreated);
		const selectedBook = this.deps.getData().selectedBook;
		if (selectedBook) {
			this.deps.navigate({ book: selectedBook.id, volume: volumeId, tab: 'chapters' });
		}
	};

	handleVolumeInlineSaved = () => {
		notifyContent('success', adminStrings.volumeSaved);
	};

	handleVolumeDeleted = () => {
		notifyContent('success', adminStrings.contentVolumeDeleted);
		const selectedBook = this.deps.getData().selectedBook;
		if (selectedBook) this.deps.navigate({ book: selectedBook.id, tab: 'volume' });
	};

	handleChapterDeleted = (chapterId: string) => {
		notifyContent('success', adminStrings.contentChapterDeleted);
		if (this.chapterDialogId === chapterId) this.chapterDialogId = null;
	};

	handleIllustrationDeleted = (illustrationId: string) => {
		notifyContent('success', adminStrings.contentIllustrationDeleted);
		if (this.illustrationDialog?.illustration?.id === illustrationId)
			this.illustrationDialog = null;
	};

	/** Reset transient dialogs when the selected book/volume changes. */
	resetForBookSelection = () => {
		this.bookDialog = null;
		this.volumeDialogOpen = false;
		this.chapterDialogId = null;
		this.illustrationDialog = null;
	};

	resetForVolumeSelection = () => {
		this.chapterDialogId = null;
		this.illustrationDialog = null;
	};
}
