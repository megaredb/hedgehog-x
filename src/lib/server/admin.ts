import { error } from '@sveltejs/kit';

const ADMIN_NOT_FOUND_MESSAGE = 'Страница не найдена';

export function isAdminRole(role: string | null | undefined): boolean {
	return role === 'admin' || role === 'author';
}

export function requireAdmin(locals: App.Locals) {
	const user = locals.user;
	if (!user || !isAdminRole(user.role)) throw error(404, ADMIN_NOT_FOUND_MESSAGE);
	return user;
}

/**
 * On hedgehog-x the single author has the same rights as an admin.
 * Kept as a named guard for call sites that need elevated access.
 */
export function requireFullAdmin(locals: App.Locals) {
	return requireAdmin(locals);
}
