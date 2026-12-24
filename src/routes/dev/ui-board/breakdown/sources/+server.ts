import { error, type RequestHandler } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { requireAdmin } from '$lib/server/admin';
import { listBreakdownSources } from '../breakdown.server';

export const GET: RequestHandler = ({ locals }) => {
	if (!dev) throw error(404, 'Страница не найдена');
	requireAdmin(locals);

	return new Response(JSON.stringify({ paths: listBreakdownSources() }), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store'
		}
	});
};
