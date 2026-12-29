import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isAdminRole } from '$lib/server/admin';
import { createRateLimiter } from '$lib/server/rate-limit';
import { searchSite } from '$lib/server/search';
import { loadFeatureSettings } from '$lib/server/site-settings';
import { createLogger } from '$lib/shared/lib/logger';
import {
	SEARCH_QUERY_MAX_LENGTH,
	SEARCH_QUERY_MIN_LENGTH,
	normalizeSearchQuery,
	type SearchAdminMode
} from '$lib/shared/lib/search';

const log = createLogger('SearchAPI');
const SEARCH_RATE_LIMIT = 120;
const SEARCH_RATE_WINDOW_MS = 60_000;
const searchLimiter = createRateLimiter(SEARCH_RATE_LIMIT, SEARCH_RATE_WINDOW_MS, {
	maxEntries: 5_000
});
const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' };

export const GET: RequestHandler = async ({ locals, url, getClientAddress }) => {
	let address = 'unknown';
	try {
		address = getClientAddress();
	} catch {
		// Non-HTTP/test contexts may not expose a client address.
	}
	const rateKey = locals.user ? `user:${locals.user.id}` : `ip:${address}`;
	if (!searchLimiter.allow(rateKey)) {
		return json(
			{ error: 'Слишком много поисковых запросов. Попробуйте чуть позже.' },
			{
				status: 429,
				headers: { ...NO_STORE_HEADERS, 'Retry-After': String(SEARCH_RATE_WINDOW_MS / 1000) }
			}
		);
	}

	const query = normalizeSearchQuery(url.searchParams.get('q'));
	if (query.length < SEARCH_QUERY_MIN_LENGTH) {
		return json(
			{ error: `Введите минимум ${SEARCH_QUERY_MIN_LENGTH} символа` },
			{ status: 400, headers: NO_STORE_HEADERS }
		);
	}
	if (query.length > SEARCH_QUERY_MAX_LENGTH) {
		return json(
			{ error: `Слишком длинный запрос (максимум ${SEARCH_QUERY_MAX_LENGTH} символов)` },
			{ status: 400, headers: NO_STORE_HEADERS }
		);
	}

	try {
		const features = await loadFeatureSettings();
		const isAdmin = isAdminRole(locals.user?.role);
		const requestedAdminMode = url.searchParams.get('adminMode');
		const adminMode: SearchAdminMode =
			isAdmin && (requestedAdminMode === 'exclude' || requestedAdminMode === 'only')
				? requestedAdminMode
				: 'all';
		const result = await searchSite(query, {
			userId: locals.user?.id ?? null,
			isAdmin,
			donorsVisible: features.donorsPageEnabled,
			includeSpoilers: url.searchParams.get('spoilers') === '1'
		});
		let groups = result.groups;
		if (adminMode === 'only') {
			groups = groups.filter((group) => group.key === 'admin');
		} else if (adminMode === 'exclude') {
			groups = groups
				.filter((group) => group.key !== 'admin')
				.map((group) => ({
					...group,
					items: group.items.filter((item) => !item.href.startsWith('/admin'))
				}))
				.filter((group) => group.items.length > 0);
		}
		const total = groups.reduce((sum, group) => sum + group.items.length, 0);
		return json({ ...result, groups, total, adminMode }, { headers: NO_STORE_HEADERS });
	} catch (error) {
		log.error('Search request failed', error);
		return json(
			{ error: 'Не удалось выполнить поиск' },
			{ status: 500, headers: NO_STORE_HEADERS }
		);
	}
};
