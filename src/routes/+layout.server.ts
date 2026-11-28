import { isAdminRole } from '$lib/server/admin';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { loadFeatureSettings, loadMediaSettings, loadMirrors } from '$lib/server/site-settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const [subscription, mirrors, mediaSettings, featureSettings] = await Promise.all([
		locals.user ? getSubscriptionSummary(locals.user.id) : null,
		loadMirrors(),
		loadMediaSettings(),
		loadFeatureSettings()
	]);
	return {
		mirrors,
		mediaProxyEnabled: mediaSettings.mediaProxyEnabled,
		donorsPageEnabled: featureSettings.donorsPageEnabled,
		isAdmin: isAdminRole(locals.user?.role),
		subscriptionActive: Boolean(subscription?.active),
		subscriptionLifetime: Boolean(subscription?.isLifetime),
		subscriptionExpiresAt: subscription?.expiresAt?.toISOString() ?? null
	};
};
