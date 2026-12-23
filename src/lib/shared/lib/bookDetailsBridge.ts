export type BookDetailsSyncHandler = (bookId: string) => Promise<void> | void;

let handler: BookDetailsSyncHandler | null = null;

/**
 * Registered by `syncService` so low-level stores can refresh a book without
 * importing the service (breaks the audio-store ↔ syncService cycle, FSD-05).
 */
export function setBookDetailsSyncHandler(next: BookDetailsSyncHandler | null): void {
	handler = next;
}

/**
 * Best-effort refresh of book details before restoring a player state. A missing
 * handler is a no-op; failures are ignored and the caller falls back to Dexie.
 */
export async function requestBookDetailsSync(bookId: string): Promise<void> {
	if (!handler) return;
	try {
		await handler(bookId);
	} catch {
		// Offline or failed refresh: restore from what is already in Dexie.
	}
}
