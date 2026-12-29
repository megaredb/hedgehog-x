import { sortBroadcastPlaylist, type BroadcastPlaylistItem } from '$lib/entities/broadcast/domain';

/**
 * Validates a host's desired programme order. Already heard/current items keep their
 * positions; all other items (normally the unplayed tail) may be arranged freely.
 * Returns the accepted id order or null when the request is malformed or moves a locked item.
 */
export function resolveBroadcastProgramOrder(
	items: readonly BroadcastPlaylistItem[],
	lockedItemIds: ReadonlySet<string>,
	requestedIds: readonly string[]
): string[] | null {
	const ordered = sortBroadcastPlaylist([...items]);
	if (requestedIds.length !== ordered.length) return null;
	const requestedSet = new Set(requestedIds);
	if (requestedSet.size !== requestedIds.length) return null;
	for (const item of ordered) {
		if (!requestedSet.has(item.id)) return null;
	}
	for (let index = 0; index < ordered.length; index += 1) {
		if (lockedItemIds.has(ordered[index].id) && requestedIds[index] !== ordered[index].id) {
			return null;
		}
	}
	return [...requestedIds];
}
