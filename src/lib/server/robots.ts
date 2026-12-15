export function buildRobotsTxt(origin: string, disallowIndexing: boolean): string {
	if (disallowIndexing) {
		return 'User-agent: *\nDisallow: /\n';
	}
	const cleanOrigin = origin.replace(/\/+$/, '');
	return `User-agent: *\nDisallow: /admin\nDisallow: /api\n\nSitemap: ${cleanOrigin}/sitemap.xml\n`;
}
