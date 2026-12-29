import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { BroadcastReplayTimeline } from './replay';
import { buildReplayMostReplayedBuckets } from './replay-most-replayed';

describe('replay Most Replayed buckets', () => {
	it('maps chapter heatmap through replay segments and leaves gaps empty', () => {
		const item = {
			id: 'item-a',
			broadcastId: 'b',
			position: 0,
			chapterId: 'chapter-a',
			versionId: 'default',
			title: 'Глава 1',
			chapterNumber: 1,
			volumeId: 'v',
			volumeTitle: 'V',
			bookId: 'bk',
			bookTitle: 'B',
			audioUrl: '/a.mp3',
			durationSeconds: 200,
			createdAt: new Date()
		};
		const timeline = {
			source: 'segments',
			items: [item],
			programDurationSeconds: 100,
			segments: [
				{
					id: 's1',
					itemId: 'item-a',
					itemIndex: 0,
					item,
					programStartSeconds: 0,
					programEndSeconds: 20,
					audioStartSeconds: 0,
					audioEndSeconds: 20,
					playbackRate: 1
				},
				{
					id: 's2',
					itemId: 'item-a',
					itemIndex: 0,
					item,
					programStartSeconds: 40,
					programEndSeconds: 70,
					audioStartSeconds: 10,
					audioEndSeconds: 55,
					playbackRate: 1.5
				}
			]
		} as unknown as BroadcastReplayTimeline;
		const source = Array.from({ length: 100 }, (_, i) => (i === 5 ? 10 : i === 20 ? 5 : 1));
		const buckets = buildReplayMostReplayedBuckets(timeline, new Map([['item-a', source]]));
		assert.ok(buckets);
		assert.equal(buckets.length, 100);
		assert.equal(buckets[30], 0);
		assert.ok(buckets[10] > 0);
		assert.ok(buckets[40] > 0);
	});

	it('returns null when no item has heatmap data', () => {
		const timeline = {
			programDurationSeconds: 100,
			segments: []
		} as unknown as BroadcastReplayTimeline;
		assert.equal(buildReplayMostReplayedBuckets(timeline, new Map()), null);
	});
});
