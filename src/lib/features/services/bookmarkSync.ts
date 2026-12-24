import { reconcileBookmarkIdsInDb, syncEngine } from '$lib/features/services/syncEngine';

export async function reconcileBookmarkIds(bookmarkIdMap: unknown): Promise<void> {
	return reconcileBookmarkIdsInDb(bookmarkIdMap);
}

/**
 * Flushes queued bookmark changes (together with any co-pending user mutations)
 * through the unified sync engine.
 */
export async function flushBookmarkQueue(fetchFn: typeof fetch = fetch): Promise<number> {
	const result = await syncEngine.flushUserMutations(fetchFn);
	return result.synced;
}
