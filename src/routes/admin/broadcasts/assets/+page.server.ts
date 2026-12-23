import { requireAdmin } from '$lib/server/admin';
import { loadBroadcastChatAssets } from '$lib/server/broadcast-chat-assets';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	return { assets: await loadBroadcastChatAssets({ includeInactive: true }) };
};
