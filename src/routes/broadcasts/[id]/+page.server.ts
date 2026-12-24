import type { PageServerLoad } from './$types';
import { loadBroadcastPage } from '$lib/server/broadcasts-page';

export const load: PageServerLoad = ({ params, locals }) =>
	loadBroadcastPage(params.id, locals.user);
