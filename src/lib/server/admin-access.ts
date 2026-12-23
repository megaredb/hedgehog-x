import { error } from '@sveltejs/kit';
import { isAdminRole } from '$lib/server/admin';

export interface AdminCapabilities {
	admin: boolean;
	fullAdmin: boolean;
}

/** Admin pages and admin-only APIs are hidden from guests and regular users. */
export function isAdminSurface(pathname: string): boolean {
	return (
		pathname === '/admin' ||
		pathname.startsWith('/admin/') ||
		pathname === '/api/admin' ||
		pathname.startsWith('/api/admin/')
	);
}

/**
 * Single guard for the whole /admin subtree (used by +layout.server.ts).
 * Guests and non-admins receive 404 so the admin surface is not disclosed.
 */
export function requireAdminLayout(locals: App.Locals): {
	user: NonNullable<App.Locals['user']>;
	capabilities: AdminCapabilities;
} {
	const admin = isAdminRole(locals.user?.role);
	if (!locals.user || !admin) throw error(404, 'Не найдено');
	return { user: locals.user, capabilities: { admin, fullAdmin: admin } };
}
