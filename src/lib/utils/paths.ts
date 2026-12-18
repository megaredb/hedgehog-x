import { resolve } from '$app/paths';

type ResolveParams = Parameters<typeof resolve>;

/**
 * Resolves an internal SvelteKit route and appends optional query parameters / hash.
 * Keeps `svelte/no-navigation-without-resolve` satisfied without ad-hoc casts or disables.
 */
export function resolveHref(
	route: ResolveParams[0],
	options?: {
		params?: Record<string, string>;
		query?: Record<string, string | number | boolean | null | undefined> | URLSearchParams;
		hash?: string;
	}
): string {
	const base = options?.params
		? (resolve as (id: string, params: Record<string, string>) => string)(
				route as string,
				options.params
			)
		: (resolve as (id: string) => string)(route as string);

	let queryStr = '';
	if (options?.query instanceof URLSearchParams) {
		queryStr = options.query.toString();
	} else if (options?.query) {
		const sp = new URLSearchParams();
		for (const [key, value] of Object.entries(options.query)) {
			if (value === null || value === undefined || value === '') continue;
			sp.set(key, String(value));
		}
		queryStr = sp.toString();
	}

	const hashStr = options?.hash
		? options.hash.startsWith('#')
			? options.hash
			: `#${options.hash}`
		: '';
	return `${base}${queryStr ? `?${queryStr}` : ''}${hashStr}`;
}
