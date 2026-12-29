import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	BroadcastPlaylistItem,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';
import { getBroadcastProgramListenProgress } from '$lib/entities/broadcast/listen-progress';

function item(id: string, durationSeconds: number): BroadcastPlaylistItem {
	return {
		id,
		broadcastId: 'b1',
		position: 0,
		chapterId: `chapter-${id}`,
		versionId: 'default',
		title: id,
		chapterNumber: 1,
		volumeId: 'v1',
		volumeTitle: 'v',
		bookId: 'bk',
		bookTitle: 'b',
		audioUrl: '/audio.mp3',
		durationSeconds,
		createdAt: new Date(0)
	};
}

function segment(
	id: string,
	itemId: string,
	audioStartSeconds: number,
	audioEndSeconds: number | null
): BroadcastTimelineSegment {
	return {
		id,
		broadcastId: 'b1',
		itemId,
		programStartSeconds: audioStartSeconds,
		programEndSeconds: null,
		audioStartSeconds,
		audioEndSeconds,
		playbackRate: 1,
		createdAt: new Date(0)
	};
}

describe('getBroadcastProgramListenProgress', () => {
	it('counts unique heard audio and ignores overlaps', () => {
		const items = [item('a', 100), item('b', 200), item('c', 300)];
		const segments = [
			segment('1', 'a', 10, 30),
			segment('2', 'a', 20, 50),
			segment('3', 'a', 60, 70),
			segment('4', 'b', 0, 50),
			segment('5', 'b', 100, 120)
		];
		const progress = getBroadcastProgramListenProgress(items, segments);
		assert.equal(progress.byItemId.get('a')?.listenedSeconds, 50);
		assert.equal(progress.byItemId.get('a')?.percent, 50);
		assert.equal(progress.byItemId.get('b')?.listenedSeconds, 70);
		assert.equal(progress.byItemId.get('c')?.listenedSeconds, 0);
		assert.equal(progress.startedCount, 2);
		assert.equal(progress.listenedSeconds, 120);
		assert.equal(progress.totalSeconds, 600);
		assert.equal(progress.percent, 20);
	});
	it('includes the still-open LIVE segment only for the current item', () => {
		const items = [item('a', 100), item('b', 200)];
		const segments = [
			segment('1', 'a', 0, 50),
			{ ...segment('2', 'a', 50, null), programEndSeconds: null }
		];
		const progress = getBroadcastProgramListenProgress(items, segments, {
			currentItemId: 'a',
			currentAudioSeconds: 80
		});
		assert.equal(progress.byItemId.get('a')?.listenedSeconds, 80);
		assert.equal(progress.byItemId.get('a')?.heard, true);
	});
	it('clips ranges to chapter duration and returns zero for empty programmes', () => {
		const items = [item('a', 100)];
		const progress = getBroadcastProgramListenProgress(items, [segment('1', 'a', 80, 150)]);
		assert.equal(progress.byItemId.get('a')?.listenedSeconds, 20);
		assert.equal(progress.percent, 20);
		const empty = getBroadcastProgramListenProgress([], []);
		assert.equal(empty.percent, 0);
		assert.equal(empty.startedCount, 0);
	});
});
