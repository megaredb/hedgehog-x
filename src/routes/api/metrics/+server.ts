import type { RequestHandler } from './$types';
import { renderPrometheus } from '$lib/server/metrics';
import { isAdminRole } from '$lib/server/admin';
import { matchesBearerToken } from '$lib/server/bearer-token';

const startedAt = Date.now();

/**
 * Minimal internal metrics endpoint. Admin/author session or METRICS_TOKEN is required;
 * no user content or identifiers are exposed.
 */
export const GET: RequestHandler = async ({ locals, request }) => {
	const token = process.env.METRICS_TOKEN;
	const authorized =
		isAdminRole(locals.user?.role) ||
		(!!token && matchesBearerToken(request.headers.get('authorization'), token));
	if (!authorized) {
		return new Response('Not Found', {
			status: 404,
			headers: { 'Cache-Control': 'private, no-store' }
		});
	}

	const uptime = (Date.now() - startedAt) / 1000;
	const body = renderPrometheus([
		'# HELP hedgehog_uptime_seconds Process uptime in seconds.',
		'# TYPE hedgehog_uptime_seconds gauge',
		`hedgehog_uptime_seconds ${uptime.toFixed(3)}`,
		'# HELP hedgehog_nodejs_info Node.js version.',
		'# TYPE hedgehog_nodejs_info gauge',
		`hedgehog_nodejs_info{version="${process.version}"} 1`
	]);

	return new Response(body, {
		headers: {
			'content-type': 'text/plain; version=0.0.4; charset=utf-8',
			'cache-control': 'no-store'
		}
	});
};
