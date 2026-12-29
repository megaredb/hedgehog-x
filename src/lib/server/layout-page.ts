import { env } from '$env/dynamic/private';
import { isAdminRole } from '$lib/server/admin';
import { canUserSubmitTimecodes } from '$lib/entities/moment';
import {
	cookieDomainAppliesToHost,
	normalizeCookieDomain,
	normalizeCookiePrefix,
	prefixedUiCookieName
} from '$lib/server/auth-cookies';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';
import { loadAdSettings } from '$lib/server/ads';
import { recordUserVisitDay } from '$lib/server/streaks';
import { loadFeatureSettings, loadMediaSettings, loadMirrors } from '$lib/server/site-settings';
import { loadGuideSettings } from '$lib/server/guide-settings';
import {
	configureMediaProxy,
	configureMirrors,
	setServerMirrorHostnameResolver
} from '$lib/shared/lib/utils';
import { getRequestEvent } from '$app/server';
import type { ServerLoadEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db, user } from '$lib/server/db';

// Request-scoped hostname for auto mirror selection during SSR. `isRuHost()`
// used to see an empty hostname on the server and always pick the primary CDN.
setServerMirrorHostnameResolver(() => {
	try {
		const event = getRequestEvent();
		const forwarded = event.request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
		const host = forwarded || event.request.headers.get('host') || event.url.hostname;
		return host.split(':')[0];
	} catch {
		return undefined;
	}
});

export const load = async ({ locals, cookies, url }: ServerLoadEvent) => {
	const [subscription, mirrors, mediaSettings, featureSettings, ads, guideSettings] =
		await Promise.all([
			locals.user ? getSubscriptionSummary(locals.user.id) : null,
			loadMirrors(),
			loadMediaSettings(),
			loadFeatureSettings(),
			loadAdSettings(),
			loadGuideSettings(),
			locals.user ? recordUserVisitDay(locals.user.id) : null
		]);
	// SSR components call resolveMediaUrl too. Without this, server HTML points
	// at the default production CDN while the client/offline cache uses the
	// configured dev CDN (or /api/media); after an offline reload those URLs 503.
	configureMirrors(mirrors);
	configureMediaProxy(Boolean(mediaSettings.mediaProxyEnabled));
	const uiCookiePrefix = normalizeCookiePrefix(env.BETTER_AUTH_COOKIE_PREFIX);
	const rawCookieDomain = normalizeCookieDomain(env.BETTER_AUTH_COOKIE_DOMAIN);
	const uiCookieDomain = cookieDomainAppliesToHost(rawCookieDomain, url.hostname)
		? (rawCookieDomain ?? null)
		: null;

	const rawTheme =
		cookies.get(prefixedUiCookieName('hedgehog_theme', uiCookiePrefix)) ??
		cookies.get('hedgehog_theme');
	const initialTheme: 'light' | 'dark' | 'system' | null =
		rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system' ? rawTheme : null;
	const rawSidebar =
		cookies.get(prefixedUiCookieName('sidebar_collapsed', uiCookiePrefix)) ??
		cookies.get('sidebar_collapsed');

	const ssrUser = locals.user
		? {
				id: locals.user.id,
				name: locals.user.name,
				email: locals.user.email,
				image: locals.user.image ?? null,
				role: locals.user.role ?? 'user',
				customName: (locals.user as { customName?: string | null }).customName ?? null,
				customAvatar: (locals.user as { customAvatar?: string | null }).customAvatar ?? null,
				telegramAvatar: (locals.user as { telegramAvatar?: string | null }).telegramAvatar ?? null,
				telegramOidcUsername:
					(locals.user as { telegramOidcUsername?: string | null }).telegramOidcUsername ?? null,
				discordAvatar: (locals.user as { discordAvatar?: string | null }).discordAvatar ?? null,
				discordUsername:
					(locals.user as { discordUsername?: string | null }).discordUsername ?? null
			}
		: null;

	let guideCompleted = false;
	if (locals.user) {
		const [guideRow] = await db
			.select({ guideCompletedAt: user.guideCompletedAt })
			.from(user)
			.where(eq(user.id, locals.user.id))
			.limit(1);
		guideCompleted = Boolean(guideRow?.guideCompletedAt);
	}

	const canSubmitTimecodes = canUserSubmitTimecodes(
		locals.user
			? {
					id: locals.user.id,
					role: locals.user.role,
					timecodeAccess: (locals.user as { timecodeAccess?: string | null }).timecodeAccess
				}
			: null,
		featureSettings,
		{ isSubscriptionBlocked: Boolean(subscription?.blocked) }
	);

	return {
		mirrors,
		ads,
		mediaProxyEnabled: mediaSettings.mediaProxyEnabled,
		donorsPageEnabled: featureSettings.donorsPageEnabled,
		offlineWarmAll: featureSettings.offlineWarmAll,
		hideChapterNavButtons: featureSettings.hideChapterNavButtons,
		snowfallEnabled: featureSettings.snowfallEnabled,
		canSubmitTimecodes,
		uiCookieDomain,
		uiCookiePrefix,
		initialTheme,
		ssrUser,
		guideSettings,
		guideCompleted,
		guideSessionId: locals.session?.id ?? null,
		userId: locals.user?.id ?? null,
		userRole: locals.user?.role ?? null,
		isAdmin: isAdminRole(locals.user?.role),
		sidebarCollapsed: rawSidebar === '1',
		subscriptionActive: Boolean(subscription?.active),
		subscriptionLifetime: Boolean(subscription?.isLifetime),
		subscriptionExpiresAt: subscription?.expiresAt?.toISOString() ?? null
	};
};

export type LayoutPageData = Awaited<ReturnType<typeof load>>;
