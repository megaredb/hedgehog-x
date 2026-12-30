import {
	getDonorLeaderboard,
	getListeningLeaderboard,
	getStreakLeaderboard
} from '$lib/server/subscriptions/reports';
import { sendLeaderboardNotificationToUser } from '$lib/server/notifications';
import type { LeaderboardKind, PublicDonorLeaderboard } from '$lib/entities/donor';
import { createLogger } from '$lib/shared/lib/logger';

const log = createLogger('LeaderboardRanks');

/** Only the first ten places are relevant for these notifications. */
export const LEADERBOARD_NOTIFICATION_LIMIT = 10;

export type LeaderboardRankSnapshot = Record<LeaderboardKind, Map<string, number>>;

const LEADERBOARD_KINDS: readonly LeaderboardKind[] = ['donations', 'listening', 'streaks'];

function ranksByUser(board: PublicDonorLeaderboard): Map<string, number> {
	return new Map(
		board.donors.flatMap((entry) =>
			entry.userId && entry.rank <= LEADERBOARD_NOTIFICATION_LIMIT
				? ([[entry.userId, entry.rank]] as const)
				: []
		)
	);
}

function captureBoardRanks(board: PublicDonorLeaderboard, snapshot: LeaderboardRankSnapshot) {
	const kind = board.kind;
	snapshot[kind] = ranksByUser(board);
}

/** Captures the current top ten of every public ranking. */
export async function captureLeaderboardRankSnapshot(
	now = new Date()
): Promise<LeaderboardRankSnapshot> {
	const [donations, listening, streaks] = await Promise.all([
		getDonorLeaderboard('all', LEADERBOARD_NOTIFICATION_LIMIT, now),
		getListeningLeaderboard(LEADERBOARD_NOTIFICATION_LIMIT, now),
		getStreakLeaderboard(LEADERBOARD_NOTIFICATION_LIMIT, now)
	]);
	const snapshot = {} as LeaderboardRankSnapshot;
	captureBoardRanks(donations, snapshot);
	captureBoardRanks(listening, snapshot);
	captureBoardRanks(streaks, snapshot);
	return snapshot;
}

export interface LeaderboardRankChange {
	kind: LeaderboardKind;
	userId: string;
	previous: number | null;
	rank: number | null;
}

/**
 * Compares two top-10 snapshots. Only changes within the top ten are returned:
 * entering the top ten, moving inside it, or leaving it (including from #10).
 */
export function diffLeaderboardRankSnapshots(
	before: LeaderboardRankSnapshot,
	after: LeaderboardRankSnapshot
): LeaderboardRankChange[] {
	const changes: LeaderboardRankChange[] = [];
	for (const kind of LEADERBOARD_KINDS) {
		const previousRanks = before[kind] ?? new Map<string, number>();
		const nextRanks = after[kind] ?? new Map<string, number>();
		for (const [userId, rank] of nextRanks) {
			if (rank > LEADERBOARD_NOTIFICATION_LIMIT) continue;
			const previous = previousRanks.get(userId);
			if (previous === rank) continue;
			changes.push({
				kind,
				userId,
				previous:
					previous !== undefined && previous <= LEADERBOARD_NOTIFICATION_LIMIT ? previous : null,
				rank
			});
		}
		for (const [userId, previous] of previousRanks) {
			if (previous > LEADERBOARD_NOTIFICATION_LIMIT) continue;
			const next = nextRanks.get(userId);
			if (next !== undefined && next <= LEADERBOARD_NOTIFICATION_LIMIT) continue;
			changes.push({ kind, userId, previous, rank: null });
		}
	}
	return changes;
}

const LEADERBOARD_COPY: Record<LeaderboardKind, { where: string; href: string }> = {
	donations: { where: 'донаторов', href: '/donors' },
	listening: { where: 'слушателей', href: '/donors?tab=listening' },
	streaks: { where: 'по сериям', href: '/donors?tab=streaks' }
};

function rankMessage(change: LeaderboardRankChange): {
	title: string;
	body: string;
	href: string;
} {
	const { where, href } = LEADERBOARD_COPY[change.kind];
	if (change.previous === null) {
		return {
			title: 'Вы вошли в топ-10 ' + where,
			body: 'Ваше место в топе: ' + change.rank + '-е.',
			href
		};
	}
	if (change.rank === null) {
		return {
			title: 'Вы вышли из топ-10 ' + where,
			body: 'Ваше прежнее место (' + change.previous + '-е) больше не входит в первую десятку.',
			href
		};
	}
	if (change.rank < change.previous) {
		return {
			title: 'Вы поднялись в топе ' + where,
			body: 'Теперь вы на ' + change.rank + '-м месте (было ' + change.previous + '-е).',
			href
		};
	}
	return {
		title: 'Позиция в топе ' + where + ' изменилась',
		body: 'Теперь вы на ' + change.rank + '-м месте (было ' + change.previous + '-е).',
		href
	};
}

export async function notifyLeaderboardRankChanges(
	before: LeaderboardRankSnapshot,
	now = new Date()
): Promise<void> {
	try {
		const after = await captureLeaderboardRankSnapshot(now);
		for (const change of diffLeaderboardRankSnapshots(before, after)) {
			await sendLeaderboardNotificationToUser({
				userId: change.userId,
				...rankMessage(change)
			});
		}
	} catch (error) {
		log.warn('Leaderboard rank notification failed', error);
	}
}
