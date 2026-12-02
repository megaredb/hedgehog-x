import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { loadMediaSettings, loadMirrors } from '$lib/server/site-settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const [subscription, mirrors, mediaSettings] = await Promise.all([
		locals.user ? getSubscriptionSummary(locals.user.id) : null,
		loadMirrors(),
		loadMediaSettings()
	]);
	return {
		mirrors,
		mediaProxyEnabled: mediaSettings.mediaProxyEnabled,
		isAdmin: isAdminRole(locals.user?.role),
		subscriptionActive: Boolean(subscription?.active),
		subscriptionLifetime: Boolean(subscription?.isLifetime),
		subscriptionExpiresAt: subscription?.expiresAt?.toISOString() ?? null
	};
};
