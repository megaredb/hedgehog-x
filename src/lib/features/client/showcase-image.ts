import { isMediaProxyEnabled, resolveMediaUrl } from '$lib/shared/lib/utils';

const SHOWCASE_WIDTHS = [640, 960, 1440, 1920] as const;
const IMAGE_KEY_EXT = /\.(?:webp|png|jpe?g|avif)$/i;

/**
 * Resolves any stored `/api/media/<key>` or `/<folder>/<file>` image path to its storage key.
 * Allows on-demand resizing via `?w=...&f=avif|webp` across all R2 image folders.
 */
export function showcaseMediaKey(url: string | null | undefined): string | null {
	if (!url) return null;
	try {
		const parsed = new URL(url, 'http://localhost');
		if (parsed.origin !== 'http://localhost') return null;
		let pathname = parsed.pathname;
		if (!pathname.startsWith('/api/media/')) return null;
		pathname = pathname.slice('/api/media/'.length);
		if (pathname.startsWith('/')) pathname = pathname.slice(1);
		if (!pathname) return null;
		const decodedSegments: string[] = [];
		for (const rawSeg of pathname.split('/')) {
			const seg = decodeURIComponent(rawSeg);
			if (!seg || seg === '.' || seg === '..' || seg.includes('\\') || seg.includes('/')) {
				return null;
			}
			decodedSegments.push(seg);
		}
		const key = decodedSegments.join('/');
		if (!IMAGE_KEY_EXT.test(key)) return null;
		return key;
	} catch {
		return null;
	}
}

export function mediaThumbUrl(
	url: string | null | undefined,
	width: 320 | 480 | 640 | 960 = 480,
	format: 'webp' | 'avif' = 'webp'
): string | null {
	if (!url) return null;
	const key = showcaseMediaKey(url);
	if (!key) return url;
	if (!isMediaProxyEnabled()) return resolveMediaUrl(url) || url;
	const encoded = key.split('/').map(encodeURIComponent).join('/');
	return `/api/media/${encoded}?w=${width}&f=${format}`;
}

export function showcaseSrcset(
	url: string | null | undefined,
	format: 'avif' | 'webp'
): string | undefined {
	const key = showcaseMediaKey(url);
	if (!key) return undefined;
	if (!isMediaProxyEnabled()) return undefined;
	const encoded = key.split('/').map(encodeURIComponent).join('/');
	return SHOWCASE_WIDTHS.map(
		(width) => `/api/media/${encoded}?w=${width}&f=${format} ${width}w`
	).join(', ');
}

export function showcasePreloadHref(url: string | null | undefined): string | null {
	const key = showcaseMediaKey(url);
	if (!key) return null;
	if (!isMediaProxyEnabled()) return null;
	const encoded = key.split('/').map(encodeURIComponent).join('/');
	return `/api/media/${encoded}?w=1440&f=avif`;
}
