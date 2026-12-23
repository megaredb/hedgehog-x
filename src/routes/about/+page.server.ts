import { inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/auth.schema';
import { loadSitePage, loadTranslators } from '$lib/server/site-content';
import { getSubscriptionSummaries } from '$lib/server/subscriptions/entitlement';
import { resolveUserAvatarSrc } from '$lib/shared/lib/user-avatar';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [page, translatorRows] = await Promise.all([loadSitePage('about'), loadTranslators()]);
	const userIds = [
		...(page.data.developers ?? []).map((developer) => developer.userId),
		...(page.data.credits ?? []).map((credit) => credit.userId),
		...translatorRows.map((translator) => translator.userId)
	].filter((id): id is string => Boolean(id));
	const ids = [...new Set(userIds)];
	const avatarRows = ids.length
		? await db
				.select({
					id: user.id,
					image: user.image,
					customAvatar: user.customAvatar,
					telegramAvatar: user.telegramAvatar,
					discordAvatar: user.discordAvatar
				})
				.from(user)
				.where(inArray(user.id, ids))
		: [];
	const summaries = await getSubscriptionSummaries(ids);
	const avatars: Record<string, { src: string | null; premium: boolean }> = {};
	for (const row of avatarRows) {
		avatars[row.id] = {
			src: resolveUserAvatarSrc(row),
			premium: Boolean(summaries.get(row.id)?.active)
		};
	}
	return { page, translators: translatorRows, avatars };
};
