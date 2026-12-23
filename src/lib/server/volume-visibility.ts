import { error } from '@sveltejs/kit';
import { isAdminRole } from '$lib/server/admin';

type Viewer = { role?: string | null } | null | undefined;

/**
 * Volume publication is checked by every public query/page. Draft volumes stay
 * visible to admins/authors so they can preview them before publishing.
 */
export function canViewVolume(viewer: Viewer, volume: { published: boolean }): boolean {
	return volume.published || isAdminRole(viewer?.role);
}

/** Filters a list of volumes for the current viewer (SSR page data). */
export function filterVisibleVolumes<T extends { published: boolean }>(
	viewer: Viewer,
	volumes: T[]
): T[] {
	return volumes.filter((volume) => canViewVolume(viewer, volume));
}

/** Direct volume URLs must look like 404 to everyone except admins/authors. */
export function assertVolumeVisible(viewer: Viewer, volume: { published: boolean }): void {
	if (!canViewVolume(viewer, volume)) throw error(404, 'Том не найден');
}
