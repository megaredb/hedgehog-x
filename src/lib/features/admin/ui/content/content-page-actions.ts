import { goto, invalidateAll } from '$app/navigation';
import { resolve } from '$app/paths';
import { preserveScroll } from '$lib/shared/lib/utils';
import { buildPaginationHref } from '$lib/shared/ui/pagination';
import { audioStore } from '$lib/features/audio-player';
import { adminToast } from '$lib/features/admin/ui/toast.svelte';
import type { AdminBook, AdminChapter, AdminVolume, ContentTab } from './types';
import {
	buildContentNavigationSearch,
	buildSortSearch,
	type ContentNavigationParams
} from './page-parts';

export interface ContentPageLocation {
	url: URL;
	bookId: string | null;
	volumeId: string | null;
	tab: ContentTab;
}

/**
 * Navigation actions of the admin content page. The URL stays the source of truth:
 * sort, pagination and dialog/search query changes are always pushed to the server
 * query through `goto`, reading the current selection via a getter.
 */
export function createContentPageActions(getLocation: () => ContentPageLocation) {
	function updateSortQuery(values: Record<string, string | null>): void {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/content') + buildSortSearch(getLocation().url, values), {
			noScroll: true,
			keepFocus: true
		});
	}

	function goToContentPage(param: 'cpage' | 'ipage', nextPage: number): void {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(buildPaginationHref(resolve('/admin/content'), getLocation().url, nextPage, param), {
			noScroll: true,
			keepFocus: true
		});
	}

	function navigate(params: ContentNavigationParams): void {
		const { url, bookId, volumeId } = getLocation();
		const search = buildContentNavigationSearch(url, params, { bookId, volumeId });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/content') + search, { noScroll: true, keepFocus: true });
	}

	function goToContentHome(): void {
		void goto(resolve('/admin/content'));
	}

	return { updateSortQuery, goToContentPage, navigate, goToContentHome };
}

export type ContentPageActions = ReturnType<typeof createContentPageActions>;

export function notifyContent(kind: 'success' | 'error', text: string): void {
	if (kind === 'error') adminToast.error(text);
	else adminToast.success(text);
}

export function notifyContentError(message: string): void {
	adminToast.error(message);
}

/** Autosave in dialogs skips page invalidation; refresh once, without scrolling. */
export async function refreshContentKeepingScroll(): Promise<void> {
	await preserveScroll(() => invalidateAll());
}

export function playContentChapterAudio(
	chapter: AdminChapter,
	selectedBook: AdminBook | null,
	selectedVolume: AdminVolume | null
): void {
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
