import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { requireAdmin } from '$lib/server/admin';
import type { PageServerLoad } from './$types';
import { buildBreakdown, resolveBreakdownEntry } from './breakdown.server';

function titleFromSource(source: string): string {
	const base = source.split('/').pop() ?? source;
	if (/^index\.(?:ts|svelte)$/.test(base)) {
		const dir = source.split('/').slice(-2, -1)[0];
		if (dir) return dir;
	}
	return base.replace(/(?:\.svelte\.ts|\.svelte|\.ts|\.css)$/, '');
}

export const load: PageServerLoad = async ({ url, locals }) => {
	if (!dev) throw error(404, 'Страница не найдена');
	requireAdmin(locals);

	const entry = resolveBreakdownEntry({
		file: url.searchParams.get('file'),
		routeFile: url.searchParams.get('routeFile'),
		page: url.searchParams.get('page')
	});
	if (!entry) throw error(404, 'Исходник не найден');

	const breakdown = buildBreakdown(entry.source, entry.routePath);
	const rawLabel = (url.searchParams.get('label') ?? '').trim().slice(0, 220);
	const title =
		rawLabel ||
		(entry.routePath
			? entry.routePath === '/'
				? 'главная'
				: entry.routePath
			: titleFromSource(entry.source));

	return { breakdown, title };
};
