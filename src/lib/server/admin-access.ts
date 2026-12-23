import { error, redirect } from '@sveltejs/kit';
import { isAdminRole } from '$lib/server/admin';

export interface AdminCapabilities {
	admin: boolean;
	fullAdmin: boolean;
}

/**
 * Single guard for the whole /admin subtree (used by +layout.server.ts).
 * Guests return to the exact admin URL they requested; non-admins get 403.
 */
export function adminAuthPath(url: URL): string {
	return `/auth?from=${encodeURIComponent(url.pathname + url.search)}`;
}

export function requireAdminLayout(
	locals: App.Locals,
	url: URL
): { user: NonNullable<App.Locals['user']>; capabilities: AdminCapabilities } {
	if (!locals.user) {
		throw redirect(303, adminAuthPath(url));
	}
	const admin = isAdminRole(locals.user.role);
	if (!admin) {
		throw error(403, 'Доступ только для администраторов');
	}
	return { user: locals.user, capabilities: { admin, fullAdmin: admin } };
}
