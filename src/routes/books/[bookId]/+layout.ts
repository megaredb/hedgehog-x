import { browser } from '$app/environment';
import { syncService } from '$lib/features/services/syncService';
import { createLogger } from '$lib/shared/lib/logger';
import type { LayoutLoad } from './$types';

const log = createLogger('Sync');

export const load: LayoutLoad = async ({ params, fetch }) => {
	const { bookId } = params;

	if (browser) {
		// Asynchronous background sync of book structure into Dexie
		syncService
			.syncBookDetails(bookId, fetch)
			.catch((err) => log.error('Failed to sync book data:', err));

		// The root layout owns the long-lived sync, but a direct book entry can
		// outrun its session effect; backoff in syncService prevents retry storms.
		syncService.syncUserData(fetch).catch((err) => log.error('Failed to sync user data:', err));
	}

	return {
		bookId
	};
};
