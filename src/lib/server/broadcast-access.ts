import { isAdminRole } from '$lib/server/admin';
import { loadFeatureSettings } from '$lib/server/site-settings';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';

const MAX_SUBSCRIPTION_CACHE = 2000;
const subscriptionCache = new Map<string, { active: boolean; expiresAt: number }>();

function setBoundedCache<T extends { expiresAt: number }>(
	cache: Map<string, T>,
	key: string,
	value: T,
	max: number
): void {
	if (cache.size >= max) {
		const oldest = cache.keys().next().value;
		if (oldest) cache.delete(oldest);
	}
	cache.set(key, value);
}

export async function hasBroadcastSubscription(userId: string): Promise<boolean> {
	const cached = subscriptionCache.get(userId);
	if (cached && cached.expiresAt > Date.now()) return cached.active;
	const summary = await getSubscriptionSummary(userId);
	const active = Boolean(summary.active);
	setBoundedCache(
		subscriptionCache,
		userId,
		{ active, expiresAt: Date.now() + 10_000 },
		MAX_SUBSCRIPTION_CACHE
	);
	return active;
}

export async function hasBroadcastAccess(
	currentUser: { id: string; role?: string | null } | null | undefined
): Promise<boolean> {
	if (!currentUser) return false;
	if (isAdminRole(currentUser.role)) return true;
	const features = await loadFeatureSettings();
	if (features.broadcastViewAll) return true;
	return hasBroadcastSubscription(currentUser.id);
}

export function isBroadcastHost(
	user: { id: string; role?: string | null } | null | undefined,
	state: { hostUserId: string | null }
): boolean {
	return Boolean(user && state.hostUserId && user.id === state.hostUserId);
}

export function canManageBroadcast(
	user: { id: string; role?: string | null } | null | undefined,
	state: { hostUserId: string | null }
): boolean {
	if (!user) return false;
	if (isAdminRole(user.role)) return true;
	return isBroadcastHost(user, state);
}

const BROADCAST_CHAT_MODERATION_ACTIONS = new Set(['pin', 'purgeUser', 'mute', 'unmute']);

export function isBroadcastChatModerationAction(action: string): boolean {
	return BROADCAST_CHAT_MODERATION_ACTIONS.has(action);
}

/**
 * Chat moderation stays available to the host of the broadcast; the remaining
 * host controls follow the community hosting subscription gate.
 */
export function canPerformBroadcastHostAction(
	user: { id: string; role?: string | null } | null | undefined,
	state: { hostUserId: string | null },
	action: string,
	hasHostingAccess: boolean
): boolean {
	if (!user || !canManageBroadcast(user, state)) return false;
	if (isAdminRole(user.role)) return true;
	return isBroadcastChatModerationAction(action) || hasHostingAccess;
}
