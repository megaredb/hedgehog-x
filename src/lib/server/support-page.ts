import { env } from '$env/dynamic/public';
import { loadSitePage } from '$lib/server/site-content';

export const load = async () => {
	const page = await loadSitePage('support');
	return {
		page,
		tonConnectManifestUrl: env.PUBLIC_TONCONNECT_MANIFEST_URL?.trim() ?? ''
	};
};

export type SupportPageData = Awaited<ReturnType<typeof load>>;
