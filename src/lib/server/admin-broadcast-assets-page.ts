import { requireAdmin } from '$lib/server/admin';
import { loadBroadcastChatAssets } from '$lib/server/broadcast-chat-assets';
import type { ServerLoadEvent } from '@sveltejs/kit';

export const load = async ({ locals }: ServerLoadEvent) => {
	requireAdmin(locals);
	return { assets: await loadBroadcastChatAssets({ includeInactive: true }) };
};

export type AdminBroadcastAssetsPageData = Awaited<ReturnType<typeof load>>;
