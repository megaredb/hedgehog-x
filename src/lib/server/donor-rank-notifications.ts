import { getDonorLeaderboard } from '$lib/server/subscriptions/reports';
import { loadFeatureSettings } from '$lib/server/site-settings';
import { sendSystemNotificationToUser } from '$lib/server/notifications';
import { createLogger } from '$lib/shared/lib/logger';

const log = createLogger('DonorRanks');

export type DonorRankSnapshot = Map<string, number>;

export async function captureDonorRankSnapshot(): Promise<DonorRankSnapshot> {
	const features = await loadFeatureSettings();
	const limit = features.donorsLeaderboardUnlimited ? null : features.donorsLeaderboardLimit;
	const board = await getDonorLeaderboard('all', limit);
	return new Map(
		board.donors.flatMap((donor) => (donor.userId ? [[donor.userId, donor.rank] as const] : []))
	);
}

export async function notifyDonorRankChanges(before: DonorRankSnapshot): Promise<void> {
	try {
		const features = await loadFeatureSettings();
		const limit = features.donorsLeaderboardUnlimited ? null : features.donorsLeaderboardLimit;
		const board = await getDonorLeaderboard('all', limit);
		const after = new Map(
			board.donors.flatMap((donor) => (donor.userId ? [[donor.userId, donor.rank] as const] : []))
		);
		for (const [userId, rank] of after) {
			const previous = before.get(userId);
			if (previous === rank) continue;
			let title: string;
			let body: string;
			if (previous === undefined) {
				title = 'Вы вошли в топ донаторов';
				body = 'Ваше место в топе: ' + rank + '-е.';
			} else if (rank < previous) {
				title = 'Вы поднялись в топе донаторов';
				body = 'Теперь вы на ' + rank + '-м месте (было ' + previous + '-е).';
			} else {
				title = 'Позиция в топе донаторов изменилась';
				body = 'Теперь вы на ' + rank + '-м месте (было ' + previous + '-е).';
			}
			await sendSystemNotificationToUser({ userId, title, body, href: '/donors' });
		}
		for (const [userId, rank] of before) {
			if (after.has(userId)) continue;
			await sendSystemNotificationToUser({
				userId,
				title: 'Вы вышли из топа донаторов',
				body: 'Ваше прежнее место (' + rank + '-е) больше не входит в топ.',
				href: '/donors'
			});
		}
	} catch (error) {
		log.warn('Donor rank notification failed', error);
	}
}
