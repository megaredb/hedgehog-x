import { error } from '@sveltejs/kit';
import { broadcastKind, canReplay, type BroadcastState } from '$lib/entities/broadcast/domain';
import { isAdminRole } from '$lib/server/admin';

/**
 * Published/replay visibility is enforced identically by SSR, state, chat,
 * progress and bookmarks. A hidden recording must look like a 404 to everyone
 * except admins/authors, even if the caller knows its UUID.
 */
export function assertBroadcastVisible(
	user: { role?: string | null } | null | undefined,
	state: BroadcastState
): void {
	const kind = broadcastKind(state);
	if (kind === 'ended' && !canReplay(state) && !isAdminRole(user?.role)) {
		throw error(404, 'Трансляция не опубликована');
	}
}
