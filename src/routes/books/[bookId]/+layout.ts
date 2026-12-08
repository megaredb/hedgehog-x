import { browser } from '$app/environment';
import { syncService } from '$lib/client/services/syncService';
import { createLogger } from '$lib/logger';
import type { LayoutLoad } from './$types';

const log = createLogger('Sync');

export const load: LayoutLoad = async ({ params, fetch }) => {
	const { bookId } = params;

	if (browser) {
		// Asynchronous background sync of book structure into Dexie
		syncService
			.syncBookDetails(bookId, fetch)
			.catch((err) => log.error('Failed to sync book data:', err));

		// User sync is owned by the root layout; doing it on every book layout
		// load caused a new POST after each failed attempt.
	}

	return {
		bookId
	};
};
