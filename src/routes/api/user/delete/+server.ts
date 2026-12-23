import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { eq, sql } from 'drizzle-orm';
import {
	dailyListeningStats,
	listeningSessions,
	subscriptionEvents,
	subscriptionPriceChanges,
	subscriptionSettings,
	subscriptions,
	user
} from '$lib/server/db/schema';
import { session } from '$lib/server/db/auth.schema';
import { env } from '$env/dynamic/private';
import { createLogger } from '$lib/shared/lib/logger';
import {
	clearSessionCookies,
	normalizeCookieDomain,
	normalizeCookiePrefix
} from '$lib/server/auth-cookies';
import { isTrustedRequest } from '$lib/server/request-origin';
import { createRateLimiter } from '$lib/server/rate-limit';
import { maybeDeleteUnusedAvatar } from '$lib/server/storage/r2-orphans';

const log = createLogger('API');
const deleteLimiter = createRateLimiter(3, 60 * 60_000);

export const POST = async ({ request, locals, cookies, url }) => {
	const currentUser = locals.user;
	if (!currentUser) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	if (!isTrustedRequest(request, url)) {
		return json({ error: 'Invalid origin' }, { status: 403 });
	}
	if (!deleteLimiter.allow(currentUser.id)) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: { 'Retry-After': '3600' } }
		);
	}

	try {
		const tableRows = await db.execute<{ exists: boolean }>(
			sql`select to_regclass('public.subscription_events') is not null as exists`
		);
		const hasSubscriptionTables = Boolean(tableRows[0]?.exists);

		const previousAvatarUrl = await db.transaction(async (tx) => {
			const [existingUser] = await tx
				.select({ customAvatar: user.customAvatar })
				.from(user)
				.where(eq(user.id, currentUser.id))
				.limit(1);
			// Keep admin audit references but remove the account and all personal data.
			// This also handles databases where older FK migrations used RESTRICT.
			if (hasSubscriptionTables) {
				await tx
					.update(subscriptionEvents)
					.set({ adminUserId: null })
					.where(eq(subscriptionEvents.adminUserId, currentUser.id));
				await tx
					.update(subscriptionPriceChanges)
					.set({ adminUserId: null })
					.where(eq(subscriptionPriceChanges.adminUserId, currentUser.id));
				await tx
					.update(subscriptionSettings)
					.set({ updatedBy: null })
					.where(eq(subscriptionSettings.updatedBy, currentUser.id));
				await tx
					.update(subscriptions)
					.set({ updatedBy: null })
					.where(eq(subscriptions.updatedBy, currentUser.id));
			}
			// Keep anonymized analytics, matching the donation ledger policy.
			await tx
				.update(listeningSessions)
				.set({ userId: null })
				.where(eq(listeningSessions.userId, currentUser.id));
			await tx
				.update(dailyListeningStats)
				.set({ userId: null })
				.where(eq(dailyListeningStats.userId, currentUser.id));
			await tx.delete(session).where(eq(session.userId, currentUser.id));
			await tx.delete(user).where(eq(user.id, currentUser.id));
			return existingUser?.customAvatar ?? null;
		});
		if (previousAvatarUrl) {
			await maybeDeleteUnusedAvatar(previousAvatarUrl).catch(() => {});
		}
		clearSessionCookies(
			cookies,
			normalizeCookiePrefix(env.BETTER_AUTH_COOKIE_PREFIX),
			normalizeCookieDomain(env.BETTER_AUTH_COOKIE_DOMAIN)
		);
		return json({ ok: true });
	} catch (e) {
		log.error('Failed to delete user:', e);
		return json({ error: 'Failed to delete account' }, { status: 500 });
	}
};

export const GET = async () => {
	return json({ error: 'Method not allowed' }, { status: 405 });
};
