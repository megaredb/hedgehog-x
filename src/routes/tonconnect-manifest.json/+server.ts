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
			iconUrl: origin + '/tonconnect-icon'
		},
		{
			headers: {
				'Access-Control-Allow-Origin': '*',
				'Cache-Control': 'no-store'
			}
		}
	);
};
