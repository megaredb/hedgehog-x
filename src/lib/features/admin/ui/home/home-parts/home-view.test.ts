import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { HOME_QUICK_ACTIONS, buildHomeStats, type AdminHomeCounts } from './home-view';

function counts(): AdminHomeCounts {
	return {
		books: 12,
		volumes: 28,
		chapters: 140,
		illustrations: 57,
		likes: 351,
		users: 1024,
		subscribers: 87
	};
}

describe('admin home stats', () => {
	it('keeps the seven cards in order and maps every count from the loader', () => {
		const stats = buildHomeStats(counts());
		assert.deepEqual(
			stats.map((stat) => stat.key),
			['books', 'volumes', 'chapters', 'illustrations', 'likes', 'listeners', 'subscribers']
		);
		assert.deepEqual(
			stats.map((stat) => stat.count),
			[12, 28, 140, 57, 351, 1024, 87]
		);
		assert.equal(stats[0].label, adminStrings.statBooks);
		assert.equal(stats[0].subtext, adminStrings.statBooksSub);
		assert.equal(stats[5].label, adminStrings.statListeners);
		assert.equal(stats[5].count, 1024, 'listeners use counts.users');
		assert.equal(stats[6].count, 87);
	});

	it('keeps zero counts visible for an empty library', () => {
		const stats = buildHomeStats({
			books: 0,
			volumes: 0,
			chapters: 0,
			illustrations: 0,
			likes: 0,
			users: 0,
			subscribers: 0
		});
		assert.equal(stats.length, 7);
		assert.ok(stats.every((stat) => stat.count === 0));
	});
});

describe('admin home quick actions', () => {
	it('has four create actions in the original order and labels', () => {
		assert.deepEqual(
			HOME_QUICK_ACTIONS.map((action) => action.key),
			['book', 'volume', 'chapter', 'illustration']
		);
		assert.deepEqual(
			HOME_QUICK_ACTIONS.map((action) => action.newParam),
			['book', 'volume', 'chapter', 'illustration']
		);
		assert.equal(HOME_QUICK_ACTIONS[0].buttonLabel, adminStrings.createBookBtn);
		assert.equal(HOME_QUICK_ACTIONS[1].buttonLabel, adminStrings.createVolumeBtn);
		assert.equal(HOME_QUICK_ACTIONS[2].buttonLabel, adminStrings.uploadChapterTitle);
		assert.equal(HOME_QUICK_ACTIONS[3].buttonLabel, adminStrings.uploadArtBtn);
		assert.equal(HOME_QUICK_ACTIONS[3].title, adminStrings.illustrationTitle);
		assert.equal(HOME_QUICK_ACTIONS[0].description, adminStrings.addBookDesc);
	});
});
