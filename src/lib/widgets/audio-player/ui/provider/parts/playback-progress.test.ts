import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '$lib/entities/audio';
import { audioVersionKey, broadcastProgressKey } from '$lib/entities/audio';
import type { BroadcastReplayTrackMeta } from '$lib/entities/broadcast';
import {
	PROGRESS_SAVE_INTERVAL,
	buildCompletedHistory,
	buildCompletedProgress,
	buildHistoryOnTimeUpdate,
	buildProgressOnTimeUpdate,
	buildReplayCompletedHistory
} from './playback-progress';

const CHAPTER_TRACK: Track = {
	id: 'chapter-1',
	url: '/chapter.mp3',
	versionId: 'default'
};

const NAMED_TRACK: Track = {
	id: 'chapter-1',
	url: '/chapter.mp3',
	versionId: 'voice-b'
};

const REPLAY_TRACK: Track = {
	id: 'chapter-1',
	url: '/replay.mp3',
	versionId: 'voice-b',
	broadcastId: 'b-1',
	broadcastLive: true,
	broadcastTitle: 'Эфир',
	broadcastBookTitle: 'Книга',
	broadcastVolumeTitle: 'Том 1',
	broadcastCoverUrl: '/cover.webp',
	broadcastHref: '/broadcasts/b-1',
	broadcastItemId: 'item-1',
	album: 'Название пункта',
	duration: 420
};

const REPLAY_META: BroadcastReplayTrackMeta = {
	segmentId: 'seg-1',
	programStartSeconds: 100,
	programEndSeconds: 200,
	audioStartSeconds: 0,
	audioEndSeconds: 100,
	programDurationSeconds: 300,
	playbackRate: 1
};

function timeUpdate(track: Track, overrides: Record<string, unknown> = {}) {
	return {
		track,
		chapterId: 'chapter-1',
		versionId: typeof track.versionId === 'string' ? track.versionId : 'default',
		progressSeconds: 42,
		now: 1000,
		replayMeta: null,
		...overrides
	};
}

describe('playback progress record builders', () => {
	it('writes a plain chapter row exactly as the provider did', () => {
		assert.equal(PROGRESS_SAVE_INTERVAL, 5000);
		assert.deepEqual(buildProgressOnTimeUpdate(timeUpdate(CHAPTER_TRACK) as never), {
			chapterId: 'chapter-1',
			baseChapterId: 'chapter-1',
			versionId: 'default',
			progressSeconds: 42,
			isCompleted: false,
			updatedAt: 1000
		});
		assert.equal(
			buildProgressOnTimeUpdate(timeUpdate(NAMED_TRACK) as never).chapterId,
			audioVersionKey('chapter-1', 'voice-b')
		);
		assert.equal(
			'broadcastId' in buildProgressOnTimeUpdate(timeUpdate(CHAPTER_TRACK) as never),
			false
		);
	});

	it('pairs the throttled chapter row with its history payload', () => {
		assert.deepEqual(buildHistoryOnTimeUpdate(timeUpdate(CHAPTER_TRACK) as never), {
			chapterId: 'chapter-1',
			versionId: 'default',
			positionSeconds: 42,
			deltaSeconds: 5,
			isCompleted: false,
			now: 1000
		});
	});

	it('writes broadcast metadata to the row and history from the same source', () => {
		const args = timeUpdate(REPLAY_TRACK, { replayMeta: REPLAY_META });
		const broadcast = {
			broadcastId: 'b-1',
			broadcastLive: true,
			broadcastTitle: 'Эфир',
			broadcastBookTitle: 'Книга',
			broadcastVolumeTitle: 'Том 1',
			broadcastCoverUrl: '/cover.webp',
			broadcastHref: '/broadcasts/b-1',
			broadcastDurationSeconds: 300,
			broadcastItemId: 'item-1',
			broadcastItemTitle: 'Название пункта'
		};
		assert.deepEqual(buildProgressOnTimeUpdate(args as never), {
			chapterId: broadcastProgressKey('b-1'),
			baseChapterId: 'chapter-1',
			versionId: 'voice-b',
			progressSeconds: 42,
			isCompleted: false,
			updatedAt: 1000,
			...broadcast
		});
		assert.deepEqual(buildHistoryOnTimeUpdate(args as never), {
			chapterId: 'chapter-1',
			versionId: 'voice-b',
			positionSeconds: 42,
			deltaSeconds: 5,
			isCompleted: false,
			now: 1000,
			broadcast
		});
	});

	it('falls back to the track duration when replay metadata is absent', () => {
		const record = buildProgressOnTimeUpdate(timeUpdate(REPLAY_TRACK));
		assert.equal(record.broadcastDurationSeconds, 420);
		const history = buildHistoryOnTimeUpdate(timeUpdate(REPLAY_TRACK));
		assert.equal(history.broadcast?.broadcastDurationSeconds, 420);
	});

	it('keeps optional broadcast fields present as undefined like the old literal', () => {
		const record = buildProgressOnTimeUpdate(
			timeUpdate({ id: 'c', url: '/c.mp3', broadcastId: 'b-9' })
		);
		for (const key of [
			'broadcastTitle',
			'broadcastBookTitle',
			'broadcastVolumeTitle',
			'broadcastCoverUrl',
			'broadcastHref',
			'broadcastDurationSeconds',
			'broadcastItemId',
			'broadcastItemTitle'
		]) {
			assert.equal(key in record, true, key);
		}
		assert.equal(record.broadcastTitle, undefined);
		assert.equal(record.broadcastLive, false);
	});

	it('builds completed chapter rows and history without broadcast fields', () => {
		const completed = buildCompletedProgress({
			track: CHAPTER_TRACK,
			chapterId: 'chapter-1',
			versionId: 'default',
			progressSeconds: 86,
			now: 2000
		});
		assert.deepEqual(completed, {
			chapterId: 'chapter-1',
			baseChapterId: 'chapter-1',
			versionId: 'default',
			progressSeconds: 86,
			isCompleted: true,
			updatedAt: 2000
		});
		assert.deepEqual(
			buildCompletedHistory({
				track: CHAPTER_TRACK,
				chapterId: 'chapter-1',
				versionId: 'default',
				durationSeconds: 86.4
			}),
			{ chapterId: 'chapter-1', versionId: 'default', positionSeconds: 86, isCompleted: true }
		);
	});

	it('marks a completed replay as not live and keeps its four broadcast fields', () => {
		const completed = buildCompletedProgress({
			track: REPLAY_TRACK,
			chapterId: 'chapter-1',
			versionId: 'voice-b',
			progressSeconds: 300,
			now: 2000
		});
		assert.deepEqual(completed, {
			chapterId: broadcastProgressKey('b-1'),
			baseChapterId: 'chapter-1',
			versionId: 'voice-b',
			progressSeconds: 300,
			isCompleted: true,
			updatedAt: 2000,
			broadcastId: 'b-1',
			broadcastLive: false,
			broadcastHref: '/broadcasts/b-1',
			broadcastTitle: 'Эфир'
		});
		assert.deepEqual(
			buildCompletedHistory({
				track: REPLAY_TRACK,
				chapterId: 'chapter-1',
				versionId: 'voice-b',
				durationSeconds: 86
			}),
			{
				chapterId: 'chapter-1',
				versionId: 'voice-b',
				positionSeconds: 86,
				isCompleted: true,
				broadcast: {
					broadcastId: 'b-1',
					broadcastLive: false,
					broadcastHref: '/broadcasts/b-1',
					broadcastTitle: 'Эфир'
				}
			}
		);
	});

	it('builds the replay-complete history with all metadata and the program duration', () => {
		assert.deepEqual(
			buildReplayCompletedHistory({
				track: REPLAY_TRACK,
				versionId: 'voice-b',
				completedProgramTime: 123.9,
				replayMeta: REPLAY_META
			}),
			{
				chapterId: 'chapter-1',
				versionId: 'voice-b',
				positionSeconds: 123,
				isCompleted: true,
				broadcast: {
					broadcastId: 'b-1',
					broadcastLive: false,
					broadcastTitle: 'Эфир',
					broadcastBookTitle: 'Книга',
					broadcastVolumeTitle: 'Том 1',
					broadcastCoverUrl: '/cover.webp',
					broadcastHref: '/broadcasts/b-1',
					broadcastDurationSeconds: 123,
					broadcastItemId: 'item-1',
					broadcastItemTitle: 'Название пункта'
				}
			}
		);
		const withoutMeta = buildReplayCompletedHistory({
			track: REPLAY_TRACK,
			versionId: 'voice-b',
			completedProgramTime: 45.8,
			replayMeta: null
		});
		assert.equal(withoutMeta.broadcast?.broadcastDurationSeconds, 45);
	});

	it('matches the pre-extraction literal rows for representative tracks', () => {
		// Baseline copies of the inline expressions removed from throttledTimeUpdate.
		function baseline(track: Track, now: number) {
			const chapterId = String(track.id);
			const versionId = typeof track.versionId === 'string' ? track.versionId : 'default';
			const isReplay = typeof track.broadcastId === 'string';
			const progressKey = isReplay
				? broadcastProgressKey(track.broadcastId as string)
				: audioVersionKey(chapterId, versionId);
			const row = {
				chapterId: progressKey,
				baseChapterId: chapterId,
				versionId,
				progressSeconds: 42,
				isCompleted: false,
				updatedAt: now,
				...(typeof track.broadcastId === 'string'
					? {
							broadcastId: track.broadcastId,
							broadcastLive: Boolean(track.broadcastLive),
							broadcastTitle:
								typeof track.broadcastTitle === 'string' ? track.broadcastTitle : undefined,
							broadcastBookTitle:
								typeof track.broadcastBookTitle === 'string' ? track.broadcastBookTitle : undefined,
							broadcastVolumeTitle:
								typeof track.broadcastVolumeTitle === 'string'
									? track.broadcastVolumeTitle
									: undefined,
							broadcastCoverUrl:
								typeof track.broadcastCoverUrl === 'string' ? track.broadcastCoverUrl : undefined,
							broadcastHref:
								typeof track.broadcastHref === 'string' ? track.broadcastHref : undefined,
							broadcastDurationSeconds:
								replayMeta?.programDurationSeconds ??
								(typeof track.duration === 'number' ? track.duration : undefined),
							broadcastItemId:
								typeof track.broadcastItemId === 'string' ? track.broadcastItemId : undefined,
							broadcastItemTitle: typeof track.album === 'string' ? track.album : undefined
						}
					: {})
			};
			return row;
		}
		const replayMeta = REPLAY_META;
		for (const track of [CHAPTER_TRACK, NAMED_TRACK, REPLAY_TRACK, { id: 'c', url: '/c' }]) {
			assert.deepEqual(
				buildProgressOnTimeUpdate(
					timeUpdate(track, { replayMeta, chapterId: String(track.id) }) as never
				),
				baseline(track, 1000)
			);
		}
	});
});
