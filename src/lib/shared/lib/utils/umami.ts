import { isRuHost } from '$lib/shared/lib/utils/mirror';

export const DEFAULT_UMAMI_HOST = 'https://cloud.umami.is';

export interface ResolvedUmamiHosts {
	primary: string;
	fallback: string | null;
}

/**
 * Normalizes a configured Umami host to an origin/base URL without trailing slash.
 * Bare hostnames (e.g. `umami.hedgehog-inc.one` or `ru-umami.hedgehog-inc.one`)
 * are upgraded to `https://`.
 */
export function normalizeUmamiHost(raw: string | null | undefined): string | null {
	if (typeof raw !== 'string') return null;
	const trimmed = raw.trim().replace(/\/+$/, '');
	if (!trimmed) return null;
	if (/^https?:\/\//i.test(trimmed)) return trimmed;
	return `https://${trimmed}`;
}

/**
 * Picks the primary and optional fallback Umami base URLs for the current hostname.
 * Supports both hyphenated (`ru-umami.*`) and dotted (`ru.umami.*`) mirror domains.
 */
export function resolveUmamiHosts(options: {
	primaryHost?: string | null;
	ruHost?: string | null;
	hostname?: string | null;
	defaultHost?: string;
}): ResolvedUmamiHosts {
	const main =
		normalizeUmamiHost(options.primaryHost) ??
		normalizeUmamiHost(options.defaultHost) ??
		DEFAULT_UMAMI_HOST;
	const ru = normalizeUmamiHost(options.ruHost);

	if (ru && isRuHost(options.hostname ?? undefined)) {
		return {
			primary: ru,
			fallback: main !== ru ? main : null
		};
	}

	return {
		primary: main,
		fallback: ru && ru !== main ? ru : null
	};
}
