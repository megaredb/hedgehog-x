import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { requireAdmin } from '$lib/server/admin';

/**
 * TEMPORARY (UI refactor wave): the dev board is public on localhost so the owner
 * can inspect updates without restarting a container. Flip
 * `UI_BOARD_PUBLIC_DURING_REFACTOR` to false after the refactor is finished to
 * restore admin/author-only access. Production is always 404.
 */
export const UI_BOARD_PUBLIC_DURING_REFACTOR = true;

export function requireUiBoardAccess(locals: App.Locals): void {
	if (!dev) throw error(404, 'Страница не найдена');
	if (!UI_BOARD_PUBLIC_DURING_REFACTOR) requireAdmin(locals);
}
