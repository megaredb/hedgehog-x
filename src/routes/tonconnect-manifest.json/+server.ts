import { json, type RequestHandler } from '@sveltejs/kit';
import { publicOrigin } from '$lib/server/public-origin';

export const GET: RequestHandler = ({ url }) => {
	const origin = publicOrigin(url);
	return json(
		{
			url: origin,
			name: 'HEDGEHOG.INC',
			iconUrl: origin + '/tonconnect-icon.png'
		},
		{
			headers: {
				'Access-Control-Allow-Origin': '*',
				'Cache-Control': 'no-store'
			}
		}
	);
};
