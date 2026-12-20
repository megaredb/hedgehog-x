import { json, type RequestHandler } from '@sveltejs/kit';
import { publicOrigin } from '$lib/server/public-origin';

export const GET: RequestHandler = ({ url }) => {
	const origin = publicOrigin(url);
	return json(
		{
			url: origin,
			name: 'HEDGEHOG.INC',
			// Served by a route handler (with CORS) rather than static/ so wallets
			// allowed to fetch the manifest can also fetch the icon cross-origin.
			// Bump v= when the icon file changes (the route is immutable-cached).
			iconUrl: origin + '/tonconnect-icon?v=2'
		},
		{
			headers: {
				'Access-Control-Allow-Origin': '*',
				'Cache-Control': 'no-store'
			}
		}
	);
};
