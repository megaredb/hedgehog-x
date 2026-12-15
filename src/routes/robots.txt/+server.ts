import { env } from '$env/dynamic/private';
import { buildRobotsTxt } from '$lib/server/robots';
import { publicOrigin } from '$lib/server/public-origin';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const disallow = env.DISALLOW_INDEXING === 'true';
	const body = buildRobotsTxt(publicOrigin(url), disallow);
	return new Response(body, {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': disallow ? 'private, no-store' : 'public, max-age=3600'
		}
	});
};
