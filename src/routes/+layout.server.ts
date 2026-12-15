import { env } from '$env/dynamic/private';
import { isAdminRole } from '$lib/server/admin';
import { normalizeCookieDomain } from '$lib/server/auth-cookies';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { loadAdSettings } from '$lib/server/ads';
import { loadFeatureSettings, loadMediaSettings, loadMirrors } from '$lib/server/site-settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const [subscription, mirrors, mediaSettings, featureSettings, ads] = await Promise.all([
		locals.user ? getSubscriptionSummary(locals.user.id) : null,
		loadMirrors(),
		loadMediaSettings(),
		loadFeatureSettings(),
		loadAdSettings()
	]);
	const rawTheme = cookies.get('hedgehog_theme');
	const initialTheme =
		rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system' ? rawTheme : null;
	return {
		mirrors,
		ads,
		mediaProxyEnabled: mediaSettings.mediaProxyEnabled,
		donorsPageEnabled: featureSettings.donorsPageEnabled,
		offlineWarmAll: featureSettings.offlineWarmAll,
		uiCookieDomain: normalizeCookieDomain(env.BETTER_AUTH_COOKIE_DOMAIN) ?? null,
		initialTheme,
		userId: locals.user?.id ?? null,
		userRole: locals.user?.role ?? null,
		isAdmin: isAdminRole(locals.user?.role),
		sidebarCollapsed: cookies.get('sidebar_collapsed') === '1',
		subscriptionActive: Boolean(subscription?.active),
		subscriptionLifetime: Boolean(subscription?.isLifetime),
		subscriptionExpiresAt: subscription?.expiresAt?.toISOString() ?? null
	};
};
