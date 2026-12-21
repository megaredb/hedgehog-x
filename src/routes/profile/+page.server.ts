import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import type { PageServerLoad } from './$types';
import { getSubscriptionSummary } from '$lib/server/subscriptions/entitlement';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		return {
			subscription: null,
			donorPrivacy: { showInDonorsList: true, showDonationAmount: false },
			registeredAt: null
		};
	}

	const [subscription, [privacyRow]] = await Promise.all([
		getSubscriptionSummary(locals.user.id),
		db
			.select({
				createdAt: user.createdAt,
				showInDonorsList: user.showInDonorsList,
				showDonationAmount: user.showDonationAmount
			})
			.from(user)
			.where(eq(user.id, locals.user.id))
			.limit(1)
	]);

	return {
		subscription,
		registeredAt: privacyRow?.createdAt?.toISOString() ?? null,
		donorPrivacy: {
			showInDonorsList: privacyRow?.showInDonorsList ?? true,
			showDonationAmount: privacyRow?.showDonationAmount ?? false
		}
	};
};
