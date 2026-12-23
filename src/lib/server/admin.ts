import { error } from '@sveltejs/kit';

export function isAdminRole(role: string | null | undefined): boolean {
	return role === 'admin' || role === 'author';
}

export function requireAdmin(locals: App.Locals) {
	if (!locals.user) {
		throw error(401, 'Требуется авторизация');
	}
	if (!isAdminRole(locals.user.role)) {
		throw error(403, 'Доступ запрещён: требуются права администратора');
	}
	return locals.user;
}

/**
 * On hedgehog-x the single author has the same rights as an admin.
 * Kept as a named guard for call sites that need elevated access.
 */
export function requireFullAdmin(locals: App.Locals) {
	return requireAdmin(locals);
}
