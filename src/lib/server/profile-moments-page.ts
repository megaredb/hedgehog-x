import { redirect, type ServerLoadEvent } from '@sveltejs/kit';
import { parseMomentProposalsQuery } from '$lib/entities/moment';
import { getUserMomentProposals } from '$lib/server/moment-proposals';
import { authRedirectHref } from '$lib/shared/lib/protected-routes';

export const load = async ({ locals, url }: ServerLoadEvent) => {
	if (!locals.user) {
		const from = `${url.pathname}${url.search}`;
		throw redirect(303, authRedirectHref(from));
	}

	const query = parseMomentProposalsQuery(url.searchParams);
	const result = await getUserMomentProposals(locals.user.id, query);
	return { query, ...result };
};

export type ProfileMomentsPageData = Awaited<ReturnType<typeof load>>;
