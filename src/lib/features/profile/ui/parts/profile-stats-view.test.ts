import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { leaderboardPlaceText } from './profile-stats-view';

describe('leaderboardPlaceText', () => {
	it('formats a rank and falls back when the user is not in a top', () => {
		assert.equal(leaderboardPlaceText(1), '1-е место');
		assert.equal(leaderboardPlaceText(12), '12-е место');
		assert.equal(leaderboardPlaceText(null), 'Пока не в топе');
	});
});
