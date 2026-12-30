import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	diffLeaderboardRankSnapshots,
	type LeaderboardRankSnapshot
} from './leaderboard-rank-notifications';

function snapshot(partial: Partial<LeaderboardRankSnapshot>): LeaderboardRankSnapshot {
	return {
		donations: new Map(),
		listening: new Map(),
		streaks: new Map(),
		...partial
	};
}

describe('leaderboard top-10 rank snapshots', () => {
	it('reports entering, rising, falling and leaving only within the top ten', () => {
		const before = snapshot({
			donations: new Map([
				['rising', 3],
				['falling', 4],
				['leaving', 10],
				['stable', 7]
			]),
			listening: new Map([['listener', 2]]),
			streaks: new Map([['streaker', 5]])
		});
		const after = snapshot({
			donations: new Map([
				['rising', 1],
				['falling', 8],
				['newcomer', 5],
				['stable', 7],
				['leaving', 11],
				['outside', 12]
			]),
			listening: new Map([['listener', 2]]),
			streaks: new Map([['streaker', 5]])
		});

		const changes = diffLeaderboardRankSnapshots(before, after);
		assert.deepEqual(changes, [
			{ kind: 'donations', userId: 'rising', previous: 3, rank: 1 },
			{ kind: 'donations', userId: 'falling', previous: 4, rank: 8 },
			{ kind: 'donations', userId: 'newcomer', previous: null, rank: 5 },
			{ kind: 'donations', userId: 'leaving', previous: 10, rank: null }
		]);
	});

	it('treats a previous rank above ten as a fresh entry and ignores no-op changes', () => {
		const before = snapshot({
			donations: new Map([['outside', 11]])
		});
		const after = snapshot({
			donations: new Map([['outside', 9]])
		});
		assert.deepEqual(diffLeaderboardRankSnapshots(before, after), [
			{ kind: 'donations', userId: 'outside', previous: null, rank: 9 }
		]);
		assert.deepEqual(diffLeaderboardRankSnapshots(after, after), []);
	});

	it('does not notify when a user remains outside the top ten', () => {
		const before = snapshot({ donations: new Map([['nobody', 12]]) });
		const after = snapshot({ donations: new Map([['nobody', 11]]) });
		assert.deepEqual(diffLeaderboardRankSnapshots(before, after), []);
	});
});
