import type { BooksPageData } from '$lib/server/books-page';

/** Минимум полей каталога, нужный карточке книги. */
export interface BooksCatalogItem {
	id: string;
	title: string;
	description?: string | null;
	coverUrl: string | null;
	blurhash?: string | null;
	volumeCount: number;
	chapterCount: number;
}

export type BooksCatalogData = BooksPageData['books'];
