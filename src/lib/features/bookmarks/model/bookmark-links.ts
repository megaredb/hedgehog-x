import { resolve } from '$app/paths';

/** Minimal book/volume shape needed to link bookmark and history rows. */
export interface BookmarkLinkItem {
	book?: { id: string } | null;
	volume?: { id: string } | null;
}

export function bookmarkVolumeHref(item: BookmarkLinkItem): string {
	return item.book && item.volume ? resolve(`/books/${item.book.id}/${item.volume.id}`) : '#';
}

export function bookmarkBookHref(item: BookmarkLinkItem): string {
	return item.book ? resolve(`/books/${item.book.id}`) + '#volumes' : '#';
}
