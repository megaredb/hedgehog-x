import type { RequestHandler } from './$types';
import iconDataUrl from '$lib/assets/tonconnect-icon.png?inline';

let icon: Uint8Array<ArrayBuffer> | null = null;

function iconBytes(): Uint8Array<ArrayBuffer> {
	if (icon) return icon;
	const comma = iconDataUrl.indexOf(',');
	icon = new Uint8Array(
		Buffer.from(comma < 0 ? iconDataUrl : iconDataUrl.slice(comma + 1), 'base64')
	);
	return icon;
}

const ICON_HEADERS = {
	'content-type': 'image/png',
	'content-length': String(iconBytes().byteLength),
	'cache-control': 'public, max-age=604800, immutable',
	'access-control-allow-origin': '*',
	'cross-origin-resource-policy': 'cross-origin'
};

export const GET: RequestHandler = () => new Response(iconBytes(), { headers: ICON_HEADERS });
