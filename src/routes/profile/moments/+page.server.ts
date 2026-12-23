import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { parseMomentProposalsQuery } from '$lib/entities/moment/proposals-query';
import { getUserMomentProposals } from '$lib/server/moment-proposals';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		const from = `${url.pathname}${url.search}`;
		throw redirect(303, `/auth?from=${encodeURIComponent(from)}`);
	}

	const query = parseMomentProposalsQuery(url.searchParams);
	const result = await getUserMomentProposals(locals.user.id, query);
	return { query, ...result };
};
