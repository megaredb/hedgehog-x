const SHOWCASE_WIDTHS = [640, 960, 1440, 1920] as const;

/**
 * Current showcase images live under the R2 home/ prefix. The media proxy can
 * resize them on demand, so the page does not need pre-generated files for
 * every new hero uploaded through the admin.
 */
export function showcaseMediaKey(url: string | null | undefined): string | null {
	if (!url) return null;
	try {
		const parsed = new URL(url, 'http://localhost');
		let pathname = parsed.pathname;
		if (pathname.startsWith('/api/media/')) {
			pathname = pathname.slice('/api/media/'.length);
		}
		if (!pathname.startsWith('/')) pathname = '/' + pathname;
		if (!pathname.startsWith('/home/')) return null;
		const key = pathname.slice(1);
		if (!key || key.includes('..') || key.includes('\\')) return null;
		return key;
	} catch {
		return null;
	}
}

export function showcaseSrcset(
	url: string | null | undefined,
	format: 'avif' | 'webp'
): string | undefined {
	const key = showcaseMediaKey(url);
	if (!key) return undefined;
	const encoded = key.split('/').map(encodeURIComponent).join('/');
	return SHOWCASE_WIDTHS.map(
		(width) => `/api/media/${encoded}?w=${width}&f=${format} ${width}w`
	).join(', ');
}

export function showcasePreloadHref(url: string | null | undefined): string | null {
	const key = showcaseMediaKey(url);
	if (!key) return null;
	const encoded = key.split('/').map(encodeURIComponent).join('/');
	return `/api/media/${encoded}?w=1440&f=avif`;
}
