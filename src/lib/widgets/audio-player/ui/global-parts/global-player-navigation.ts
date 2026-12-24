import { resolve } from '$app/paths';
import type { Track } from '$lib/entities/audio';

/** Broadcast URL for the current track (broadcastId wins over book links). */
export function resolveBroadcastHref(track: Track | null | undefined): string | undefined {
	const id = track?.broadcastId;
	return typeof id === 'string' && id ? resolve('/broadcasts/[id]', { id }) : undefined;
}

/** Book/volume URL for the current track; undefined on the current page or without ids. */
export function resolveVolumeHref(
	track: Track | null | undefined,
	broadcastHref: string | undefined,
	pathname: string
): string | undefined {
	if (broadcastHref) return broadcastHref;
	if (!track?.bookId || !track?.volumeId) return undefined;
	const targetPath = resolve(`/books/${track.bookId}/${track.volumeId}`);
	if (targetPath === pathname) return undefined;
	return targetPath;
}
