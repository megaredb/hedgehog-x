import { error } from '@sveltejs/kit';
import { broadcastKind, canReplay, type BroadcastState } from '$lib/entities/broadcast';
import { isAdminRole } from '$lib/server/admin';

/**
 * Published/replay visibility is enforced identically by SSR, state, chat,
 * progress and bookmarks. A hidden recording must look like a 404 to everyone
 * except admins/authors, even if the caller knows its UUID.
 */
export function assertBroadcastVisible(
	user: { id?: string; role?: string | null } | null | undefined,
	state: BroadcastState
): void {
	const isOwner = Boolean(user?.id && state.hostUserId === user.id);
	if (state.cancelledAt && !isAdminRole(user?.role) && !isOwner) {
		throw error(404, 'Трансляция отменена');
	}
	const kind = broadcastKind(state);
	if (kind === 'ended' && !canReplay(state) && !isAdminRole(user?.role)) {
		throw error(404, 'Трансляция не опубликована');
	}
}
