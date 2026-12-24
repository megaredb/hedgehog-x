import { isAdminRole } from '$lib/server/admin';
import {
	getSubscriptionSummary,
	hasSubscriptionHistory
} from '$lib/server/subscriptions/entitlement';
import { loadFeatureSettings } from '$lib/server/site-settings';

/**
 * Active subscription is required for hosts. `broadcastCreateAll` is only a
 * fallback for users who never had a subscription; it must not turn an expired
 * subscription back on.
 */
export async function canCreateCommunityBroadcast(
	userId: string,
	role: string | null | undefined
): Promise<boolean> {
	if (isAdminRole(role)) return true;
	const summary = await getSubscriptionSummary(userId);
	if (summary.active) return true;
	const features = await loadFeatureSettings();
	if (!features.broadcastCreateAll) return false;
	// Users with any subscription history (record, source row, or source activation
	// event) have already had access; after expiry the all-access toggle must not
	// bypass the subscription gate. This also covers source-only Telegram/Discord
	// subscriptions that never created a subscriptions row.
	return !(await hasSubscriptionHistory(userId));
}

export async function canManageCommunityBroadcast(
	userId: string,
	role: string | null | undefined
): Promise<boolean> {
	// Hosting must follow the same rule as creation: otherwise a user allowed
	// by broadcastCreateAll can schedule a broadcast but cannot start or end it.
	return canCreateCommunityBroadcast(userId, role);
}
