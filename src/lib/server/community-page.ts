import { loadSitePage } from '$lib/server/site-content';

export const load = async () => {
	const page = await loadSitePage('community');
	return { page };
};

export type CommunityPageData = Awaited<ReturnType<typeof load>>;
