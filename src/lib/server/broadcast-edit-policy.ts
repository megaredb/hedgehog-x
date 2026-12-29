import { isAdminRole } from '$lib/server/admin';
import { canCreateCommunityBroadcast } from '$lib/server/subscription-access';

export type BroadcastLifecycle = 'scheduled' | 'live' | 'ended' | 'cancelled';

export interface BroadcastLifecycleState {
	hostUserId: string | null;
	startedAt: Date | null;
	endedAt: Date | null;
	cancelledAt?: Date | null;
}

export function broadcastLifecycle(state: BroadcastLifecycleState): BroadcastLifecycle {
	if (state.cancelledAt) return 'cancelled';
	if (state.endedAt) return 'ended';
	if (state.startedAt) return 'live';
	return 'scheduled';
}

export interface BroadcastEditCapabilities {
	lifecycle: BroadcastLifecycle;
	canEdit: boolean;
	canEditDetails: boolean;
	canEditSchedule: boolean;
	canEditProgram: boolean;
	canEditSettings: boolean;
	canDelete: boolean;
	canCancel: boolean;
	canEnd: boolean;
	canResume: boolean;
}

/**
 * One authority for broadcast edit/delete/cancel actions. Admins may manage
 * every broadcast; a host needs active creation rights to edit, but can always
 * delete their own broadcast. A host may end a live broadcast after losing
 * premium; only restarting a cancelled broadcast requires active rights.
 */
export async function getBroadcastEditCapabilities(
	user: { id: string; role?: string | null } | null | undefined,
	state: BroadcastLifecycleState
): Promise<BroadcastEditCapabilities> {
	const admin = Boolean(user && isAdminRole(user.role));
	const owner = Boolean(user && state.hostUserId && user.id === state.hostUserId);
	const rights = admin || (owner && (await canCreateCommunityBroadcast(user!.id, user!.role)));
	const lifecycle = broadcastLifecycle(state);
	const canManage = admin || owner;
	const canEditDetails = canManage && rights;
	const canEditSchedule =
		canEditDetails && (lifecycle === 'scheduled' || lifecycle === 'cancelled');
	const canEditProgram = canEditDetails && lifecycle !== 'ended';
	const canEditSettings = canEditDetails && lifecycle !== 'ended';
	return {
		lifecycle,
		canEdit: canEditDetails,
		canEditDetails,
		canEditSchedule,
		canEditProgram,
		canEditSettings,
		canDelete: canManage,
		canCancel:
			canManage && (lifecycle === 'scheduled' || lifecycle === 'cancelled') && (admin || rights),
		canEnd: canManage && lifecycle === 'live',
		canResume: canManage && lifecycle === 'cancelled' && rights
	};
}

/** Cancel scheduled broadcasts of a host whose creation rights have expired. */
export async function cancelExpiredScheduledForUser(
	userId: string,
	canHost: boolean
): Promise<void> {
	if (canHost) return;
	const { db } = await import('$lib/server/db');
	const { broadcasts } = await import('$lib/server/db');
	const { and, eq, isNull } = await import('drizzle-orm');
	await db
		.update(broadcasts)
		.set({ cancelledAt: new Date(), updatedAt: new Date() })
		.where(
			and(
				eq(broadcasts.hostUserId, userId),
				isNull(broadcasts.startedAt),
				isNull(broadcasts.endedAt),
				isNull(broadcasts.cancelledAt)
			)
		);
}
