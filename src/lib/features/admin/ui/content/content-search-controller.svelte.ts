import type { AdminContentPageData } from '$lib/server/admin-content-page';
import type { ContentNavigationParams } from './page-parts';
import type { ContentTab } from './types';

export interface ContentSearchControllerDeps {
	getData: () => AdminContentPageData;
	getSelection: () => { bookId: string | null; volumeId: string | null; tab: ContentTab };
	navigate: (params: ContentNavigationParams) => void;
	selectBook: (bookId: string) => void;
	openChapter: (chapterId: string) => void;
}

/**
 * Debounced search input of the admin content page. The query itself lives in
 * the URL: typing keeps a local override, and submitting pushes the trimmed
 * value to the server so results, selection and pagination stay linkable.
 */
export function createContentSearchController(deps: ContentSearchControllerDeps) {
	let value = $derived(deps.getData().q ?? '');
	let searchTimer: ReturnType<typeof setTimeout> | undefined;

	function applySearch(input: string) {
		const query = input.trim();
		if (query === (deps.getData().q ?? '')) return;
		const { bookId, volumeId, tab } = deps.getSelection();
		deps.navigate({ book: bookId, volume: volumeId, tab, q: query || null });
	}

	function handleInput(input: string) {
		value = input;
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => applySearch(value), 320);
	}

	function submit() {
		clearTimeout(searchTimer);
		applySearch(value);
	}

	function clear() {
		clearTimeout(searchTimer);
		value = '';
		const { bookId, volumeId, tab } = deps.getSelection();
		deps.navigate({ book: bookId, volume: volumeId, tab });
	}

	function openBook(bookId: string) {
		deps.selectBook(bookId);
	}

	function openVolume(bookId: string, volumeId: string) {
		deps.navigate({ book: bookId, volume: volumeId, tab: 'chapters' });
	}

	function openChapter(bookId: string, volumeId: string, chapterId: string) {
		deps.openChapter(chapterId);
		deps.navigate({ book: bookId, volume: volumeId, tab: 'chapters' });
	}

	function openIllustration(bookId: string, volumeId: string) {
		deps.navigate({ book: bookId, volume: volumeId, tab: 'illustrations' });
	}

	function destroy() {
		clearTimeout(searchTimer);
	}

	return {
		get value() {
			return value;
		},
		handleInput,
		submit,
		clear,
		openBook,
		openVolume,
		openChapter,
		openIllustration,
		destroy
	};
}
