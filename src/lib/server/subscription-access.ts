import { isAdminRole } from '$lib/server/admin';
import {
	getSubscriptionRecord,
	getSubscriptionSummary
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
	// Users with a subscription record have already had access; after expiry
	// the all-access toggle must not bypass the subscription gate.
	return (await getSubscriptionRecord(userId)) === null;
}

export async function canManageCommunityBroadcast(
	userId: string,
	role: string | null | undefined
): Promise<boolean> {
	if (isAdminRole(role)) return true;
	return (await getSubscriptionSummary(userId)).active;
}
