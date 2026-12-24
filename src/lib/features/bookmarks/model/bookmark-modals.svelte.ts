import { deleteBookmarkWithClip, saveBookmarkEdit } from '$lib/features/client';
import type {
	BookmarkEditorTarget,
	BookmarkSavePayload
} from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
import type { BookmarkClipTarget, SharedClipsController } from '$lib/features/services';

/**
 * Modal state and the local save/delete flow shared by /bookmarks and the volume bookmarks tab.
 * The optimistic Dexie update and the shared-clip sync stay in one place.
 */
export class BookmarkModals<T extends { id: string }> {
	bookmarkToEdit = $state<T | null>(null);
	editTarget = $state<BookmarkEditorTarget | null>(null);
	isEditModalOpen = $state(false);
	isSavingEdit = $state(false);
	bookmarkToDelete = $state<T | null>(null);
	isDeleteModalOpen = $state(false);

	constructor(
		private readonly clips: SharedClipsController,
		private readonly getClipTarget: (bookmark: T) => BookmarkClipTarget | null
	) {}

	openDelete(bookmark: T): void {
		this.bookmarkToDelete = bookmark;
		this.isDeleteModalOpen = true;
	}

	closeEdit(): void {
		this.bookmarkToEdit = null;
		this.editTarget = null;
	}

	closeDelete(): void {
		this.isDeleteModalOpen = false;
		this.bookmarkToDelete = null;
	}

	saveEdit = async (payload: BookmarkSavePayload): Promise<void> => {
		if (!this.bookmarkToEdit || this.isSavingEdit) return;
		this.isSavingEdit = true;
		try {
			const edited = this.bookmarkToEdit;
			await saveBookmarkEdit({
				bookmark: edited,
				payload,
				previousTarget: this.getClipTarget(edited),
				clips: this.clips
			});

			this.isEditModalOpen = false;
			this.bookmarkToEdit = null;
			this.editTarget = null;
		} finally {
			this.isSavingEdit = false;
		}
	};

	confirmDelete = async (): Promise<void> => {
		if (!this.bookmarkToDelete) return;
		const deleted = this.bookmarkToDelete;
		await deleteBookmarkWithClip({
			bookmark: deleted,
			clipTarget: this.getClipTarget(deleted),
			clips: this.clips
		});

		this.isDeleteModalOpen = false;
		this.bookmarkToDelete = null;
	};
}
