import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isMomentSpoilerLocked } from '$lib/entities/moment/spoilers';

describe('isMomentSpoilerLocked', () => {
	it('locks future moments and unlocks moments at or before reached playback time', () => {
		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 120,
				reachedSeconds: 60,
				showAllSpoilers: false,
				isChapterCompleted: false
			}),
			true
		);

		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 120,
				reachedSeconds: 120,
				showAllSpoilers: false,
				isChapterCompleted: false
			}),
			false
		);

		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 120,
				reachedSeconds: 180,
				showAllSpoilers: false,
				isChapterCompleted: false
			}),
			false
		);
	});

	it('keeps timestamp 0 locked until playback actually starts', () => {
		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 0,
				reachedSeconds: 0,
				showAllSpoilers: false,
				isChapterCompleted: false
			}),
			true
		);

		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 0,
				reachedSeconds: 1,
				showAllSpoilers: false,
				isChapterCompleted: false
			}),
			false
		);
	});

	it('unlocks future moments when showAllSpoilers or completed', () => {
		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 500,
				reachedSeconds: 10,
				showAllSpoilers: true,
				isChapterCompleted: false
			}),
			false
		);

		assert.equal(
			isMomentSpoilerLocked({
				timestampSeconds: 500,
				reachedSeconds: 10,
				showAllSpoilers: false,
				isChapterCompleted: true
			}),
			false
		);
	});
});
