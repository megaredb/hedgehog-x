import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { requireAdmin } from '$lib/server/admin';

/** Dev-only refactor board. Admin/author only; production is always 404. */

export function requireUiBoardAccess(locals: App.Locals): void {
	if (!dev) throw error(404, 'Страница не найдена');
	requireAdmin(locals);
}
