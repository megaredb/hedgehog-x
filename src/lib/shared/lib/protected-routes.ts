/** Routes that require a signed-in user before they can render. */
export const PROTECTED_ROUTE_PREFIXES = ['/notifications', '/profile', '/broadcasts/new'] as const;

function normalizePathname(pathname: string): string {
	const path = pathname.split(/[?#]/, 1)[0] || '/';
	if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
	return path;
}

/**
 * Central definition shared by the server guard (direct URL loads) and the
 * client navigation guard (SPA link clicks). `/history` is deliberately public:
 * guests can listen before signing in, and logout still clears local history.
 * `/admin` is not listed here because it must stay an indistinguishable 404.
 */
export function isProtectedRoute(pathname: string): boolean {
	const path = normalizePathname(pathname);
	return PROTECTED_ROUTE_PREFIXES.some(
		(prefix) => path === prefix || path.startsWith(`${prefix}/`)
	);
}

/**
 * The profile page has a guest placeholder load and applies the shared list in
 * the root layout after hydration. Nested `/profile/moments` and all other
 * protected routes are rejected by the server guard before loading.
 */
export function isServerProtectedRoute(pathname: string): boolean {
	return isProtectedRoute(pathname) && normalizePathname(pathname) !== '/profile';
}

export function authRedirectHref(from: string): string {
	return `/auth?from=${encodeURIComponent(from)}`;
}
