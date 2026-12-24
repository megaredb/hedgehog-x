import { type RequestHandler } from '@sveltejs/kit';
import { requireUiBoardAccess } from '$lib/server/ui-board-access';
import { listBreakdownSources } from '../breakdown.server';

export const GET: RequestHandler = ({ locals }) => {
	requireUiBoardAccess(locals);

	return new Response(JSON.stringify({ paths: listBreakdownSources() }), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store'
		}
	});
};
