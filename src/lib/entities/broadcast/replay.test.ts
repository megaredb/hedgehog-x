import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildBroadcastReplayTimeline,
	broadcastReplayProgramTimeFromAudio,
	readBroadcastReplayTrackMeta,
	replayTrackMetaForSegment,
	resolveBroadcastReplayGap,
	resolveBroadcastReplayPosition,
	resolveReplayStartProgramTime,
	type BroadcastReplaySegment
} from '$lib/entities/broadcast/replay';
import type {
	BroadcastPlaylistItem,
	BroadcastState,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';

const START = new Date('2026-01-01T10:00:00.000Z');

function makeItem(
	overrides: Partial<BroadcastPlaylistItem> &
		Pick<BroadcastPlaylistItem, 'id' | 'position' | 'durationSeconds'>
): BroadcastPlaylistItem {
	return {
		broadcastId: 'b1',
		chapterId: 'chapter-' + overrides.id,
		versionId: 'default',
		title: 'Item ' + overrides.id,
		chapterNumber: overrides.position + 1,
		volumeId: 'v1',
		volumeTitle: 'Volume',
		bookId: 'bk1',
		bookTitle: 'Book',
		audioUrl: '/audio/' + overrides.id + '.mp3',
		createdAt: new Date('2025-12-31T00:00:00.000Z'),
		...overrides
	};
}

const playlist: BroadcastPlaylistItem[] = [
	makeItem({ id: 'a', position: 0, durationSeconds: 100 }),
	makeItem({ id: 'b', position: 1, durationSeconds: 200 }),
	makeItem({ id: 'c', position: 2, durationSeconds: 50 })
];

function makeState(overrides: Partial<BroadcastState> = {}): BroadcastState {
	return {
		id: 'b1',
		items: [],
		currentItemId: null,
		programDurationSeconds: 3600,
		segments: [],
		chapterId: 'chapter-legacy',
		title: 'Legacy broadcast',
		description: null,
		coverUrl: null,
		coverBlurhash: null,
		volumeBlurhash: null,
		scheduledStartAt: START,
		startedAt: null,
		endedAt: null,
		saveRecording: true,
		publishAfterEnd: true,
		chatEnabled: true,
		autoStart: true,
		publishedAt: null,
		hostUserId: null,
		hostName: null,
		playbackPositionSeconds: null,
		playbackUpdatedAt: null,
		playbackPlaying: false,
		playbackRate: 1,
		activeIllustrationId: null,
		versionId: 'default',
		versionTitle: null,
		chapterTitle: 'Legacy chapter',
		volumeTitle: 'Legacy volume',
		bookTitle: 'Legacy book',
		audioUrl: '/audio/legacy.mp3',
		durationSeconds: 3600,
		volumeId: 'v1',
		bookId: 'bk1',
		...overrides
	};
}

function seg(
	id: string,
	itemId: string,
	programStartSeconds: number,
	programEndSeconds: number | null,
	audioStartSeconds: number,
	audioEndSeconds: number | null,
	playbackRate = 1
): BroadcastTimelineSegment {
	return {
		id,
		broadcastId: 'b1',
		itemId,
		programStartSeconds,
		programEndSeconds,
		audioStartSeconds,
		audioEndSeconds,
		playbackRate,
		createdAt: START
	};
}

const segments: BroadcastTimelineSegment[] = [
	seg('s1', 'a', 0, 30, 0, 30),
	seg('s2', 'b', 40, 70, 10, 40),
	seg('s3', 'b', 80, 100, 45, 65),
	seg('s4', 'c', 110, 130, 0, 20)
];

describe('buildBroadcastReplayTimeline', () => {
	it('prefers actual segments in program order', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [...segments].reverse(),
				programDurationSeconds: 150,
				durationSeconds: 50
			})
		);
		assert.equal(timeline.source, 'segments');
		assert.equal(timeline.segments.length, 4);
		assert.deepEqual(
			timeline.segments.map((segment) => [
				segment.id,
				segment.itemId,
				segment.programStartSeconds,
				segment.programEndSeconds,
				segment.audioStartSeconds,
				segment.audioEndSeconds
			]),
			[
				['s1', 'a', 0, 30, 0, 30],
				['s2', 'b', 40, 70, 10, 40],
				['s3', 'b', 80, 100, 45, 65],
				['s4', 'c', 110, 130, 0, 20]
			]
		);
		assert.equal(timeline.programDurationSeconds, 130);
	});

	it('falls back to sequential timeline when segments are empty (multi-item)', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({ items: playlist, programDurationSeconds: 350, durationSeconds: 50 })
		);
		assert.equal(timeline.source, 'sequential');
		assert.deepEqual(
			timeline.segments.map((segment) => [
				segment.itemId,
				segment.programStartSeconds,
				segment.programEndSeconds,
				segment.audioStartSeconds,
				segment.audioEndSeconds
			]),
			[
				['a', 0, 100, 0, 100],
				['b', 100, 300, 0, 200],
				['c', 300, 350, 0, 50]
			]
		);
		assert.equal(timeline.programDurationSeconds, 350);
	});

	it('falls back to the single legacy item without items or segments', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({ programDurationSeconds: 120, durationSeconds: 120 })
		);
		assert.equal(timeline.source, 'single');
		assert.equal(timeline.segments.length, 1);
		assert.equal(timeline.segments[0].programStartSeconds, 0);
		assert.equal(timeline.segments[0].programEndSeconds, 120);
		assert.equal(timeline.segments[0].item.chapterId, 'chapter-legacy');
		assert.equal(timeline.segments[0].item.audioUrl, '/audio/legacy.mp3');
	});

	it('normalizes an open-ended segment to its audio end', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('open', 'a', 0, null, 5, null)],
				programDurationSeconds: 100
			})
		);
		assert.equal(timeline.source, 'segments');
		assert.equal(timeline.segments[0].programEndSeconds, 95);
		assert.equal(timeline.segments[0].audioEndSeconds, 100);
	});

	it('ignores segments referencing unknown items', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('stale', 'missing', 0, 10, 0, 10)],
				programDurationSeconds: 350
			})
		);
		assert.equal(timeline.source, 'sequential');
	});
});

describe('replay playbackRate mapping', () => {
	it('maps program time to audio by segment playbackRate', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('fast', 'a', 0, 20, 0, 40, 2)],
				programDurationSeconds: 20
			})
		);
		assert.equal(timeline.segments[0].playbackRate, 2);
		const at5 = resolveBroadcastReplayPosition(timeline, 5);
		assert.equal(at5.status === 'segment' && at5.audioPositionSeconds, 10);
		const at15 = resolveBroadcastReplayPosition(timeline, 15);
		assert.equal(at15.status === 'segment' && at15.audioPositionSeconds, 30);
		const atEnd = resolveBroadcastReplayPosition(timeline, 19.5);
		assert.equal(atEnd.status === 'segment' && atEnd.audioPositionSeconds, 39);
		assert.equal(resolveBroadcastReplayPosition(timeline, 20).status, 'completed');
	});

	it('derives an open segment program end as audio duration / playbackRate', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('open-fast', 'a', 0, null, 0, 60, 1.5)],
				programDurationSeconds: 0
			})
		);
		assert.equal(timeline.segments[0].programEndSeconds, 40);
		assert.equal(timeline.segments[0].playbackRate, 1.5);
		assert.equal(timeline.programDurationSeconds, 40);
		const resolved = resolveBroadcastReplayPosition(timeline, 10);
		assert.equal(resolved.status === 'segment' && resolved.audioPositionSeconds, 15);
		assert.equal(resolveBroadcastReplayPosition(timeline, 40).status, 'completed');
	});

	it('converts audio time back to program time dividing by playbackRate', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('fast', 'a', 0, 20, 0, 40, 2)],
				programDurationSeconds: 20
			})
		);
		const meta = replayTrackMetaForSegment(timeline.segments[0], 20);
		assert.equal(meta.playbackRate, 2);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 10), 5);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 40), 20);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 5), 2.5);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 100), 20);
	});

	it('keeps playbackRate in track metadata and defaults legacy metadata to 1', () => {
		const timeline = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('fast', 'a', 0, 20, 0, 40, 2)],
				programDurationSeconds: 20
			})
		);
		const meta = replayTrackMetaForSegment(timeline.segments[0], 20);
		assert.equal(readBroadcastReplayTrackMeta({ broadcastReplay: meta })?.playbackRate, 2);
		const legacy = { ...meta };
		delete (legacy as Partial<typeof meta>).playbackRate;
		assert.equal(readBroadcastReplayTrackMeta({ broadcastReplay: legacy })?.playbackRate, 1);
		assert.equal(
			readBroadcastReplayTrackMeta({ broadcastReplay: { ...meta, playbackRate: 'fast' } }),
			null
		);
		assert.equal(
			readBroadcastReplayTrackMeta({ broadcastReplay: { ...meta, playbackRate: 9 } })?.playbackRate,
			2
		);
	});
});

describe('resolveBroadcastReplayGap', () => {
	const timeline = buildBroadcastReplayTimeline(
		makeState({ items: playlist, segments, programDurationSeconds: 150, durationSeconds: 50 })
	);

	it('returns the gap at the requested program time with remaining seconds', () => {
		const gap = resolveBroadcastReplayGap(timeline, 35);
		assert.ok(gap);
		assert.equal(gap.previousSegment.id, 's1');
		assert.equal(gap.nextSegment.id, 's2');
		assert.equal(gap.programTimeSeconds, 35);
		assert.equal(gap.gapStartSeconds, 30);
		assert.equal(gap.gapEndSeconds, 40);
		assert.equal(gap.remainingSeconds, 5);
	});

	it('includes the gap start boundary but not the next segment start', () => {
		assert.equal(resolveBroadcastReplayGap(timeline, 30)?.remainingSeconds, 10);
		assert.equal(resolveBroadcastReplayGap(timeline, 40), null);
		assert.equal(resolveBroadcastReplayGap(timeline, 100)?.remainingSeconds, 10);
		assert.equal(resolveBroadcastReplayGap(timeline, 130), null);
	});

	it('returns null for playable times and invalid values', () => {
		assert.equal(resolveBroadcastReplayGap(timeline, 15), null);
		assert.equal(resolveBroadcastReplayGap(timeline, Number.NaN), null);
	});
});

describe('resolveBroadcastReplayPosition', () => {
	const timeline = buildBroadcastReplayTimeline(
		makeState({
			items: playlist,
			segments,
			programDurationSeconds: 150,
			durationSeconds: 50
		})
	);

	it('maps program time to the segment audio offset', () => {
		const first = resolveBroadcastReplayPosition(timeline, 15);
		assert.equal(first.status, 'segment');
		if (first.status !== 'segment') return;
		assert.equal(first.segment.id, 's1');
		assert.equal(first.segmentIndex, 0);
		assert.equal(first.programTimeSeconds, 15);
		assert.equal(first.audioPositionSeconds, 15);
		assert.equal(first.jumped, false);

		const second = resolveBroadcastReplayPosition(timeline, 45);
		assert.equal(second.status, 'segment');
		if (second.status !== 'segment') return;
		assert.equal(second.segment.id, 's2');
		assert.equal(second.audioPositionSeconds, 15);
	});

	it('jumps over pause gaps to the next segment start', () => {
		const gap1 = resolveBroadcastReplayPosition(timeline, 35);
		assert.equal(gap1.status, 'segment');
		if (gap1.status !== 'segment') return;
		assert.equal(gap1.segment.id, 's2');
		assert.equal(gap1.programTimeSeconds, 40);
		assert.equal(gap1.audioPositionSeconds, 10);
		assert.equal(gap1.jumped, true);

		const boundaryGap = resolveBroadcastReplayPosition(timeline, 70);
		assert.equal(boundaryGap.status, 'segment');
		if (boundaryGap.status !== 'segment') return;
		assert.equal(boundaryGap.segment.id, 's3');
		assert.equal(boundaryGap.programTimeSeconds, 80);
		assert.equal(boundaryGap.audioPositionSeconds, 45);
		assert.equal(boundaryGap.jumped, true);

		const gap2 = resolveBroadcastReplayPosition(timeline, 100);
		assert.equal(gap2.status, 'segment');
		if (gap2.status !== 'segment') return;
		assert.equal(gap2.segment.id, 's4');
		assert.equal(gap2.programTimeSeconds, 110);
		assert.equal(gap2.audioPositionSeconds, 0);
		assert.equal(gap2.jumped, true);
	});

	it('completes after the last actual segment and ignores a trailing planned gap', () => {
		for (const time of [130, 140, 150, 500]) {
			const resolved = resolveBroadcastReplayPosition(timeline, time);
			assert.equal(resolved.status, 'completed', 'time ' + time);
			if (resolved.status === 'completed') {
				assert.equal(resolved.programTimeSeconds, 130);
			}
		}
	});

	it('clamps negative or non-finite program time to the first segment', () => {
		for (const time of [-10, Number.NaN, Number.POSITIVE_INFINITY]) {
			const resolved = resolveBroadcastReplayPosition(timeline, time);
			assert.equal(resolved.status, 'segment');
			if (resolved.status === 'segment') {
				assert.equal(resolved.segment.id, 's1');
				assert.equal(resolved.audioPositionSeconds, 0);
			}
		}
	});

	it('jumps to the first segment when program time starts with a pause', () => {
		const delayed = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('late', 'a', 10, 20, 0, 10)],
				programDurationSeconds: 100
			})
		);
		const resolved = resolveBroadcastReplayPosition(delayed, 0);
		assert.equal(resolved.status, 'segment');
		if (resolved.status !== 'segment') return;
		assert.equal(resolved.segment.id, 'late');
		assert.equal(resolved.programTimeSeconds, 10);
		assert.equal(resolved.audioPositionSeconds, 0);
		assert.equal(resolved.jumped, true);
	});

	it('clamps audio offset when the program range is longer than audio range', () => {
		const clamped = buildBroadcastReplayTimeline(
			makeState({
				items: playlist,
				segments: [seg('s1', 'a', 0, 50, 0, 20)],
				programDurationSeconds: 100
			})
		);
		const resolved = resolveBroadcastReplayPosition(clamped, 30);
		assert.equal(resolved.status, 'segment');
		if (resolved.status !== 'segment') return;
		assert.equal(resolved.audioPositionSeconds, 20);
	});

	it('resolves official sequential fallback without segments', () => {
		const sequential = buildBroadcastReplayTimeline(
			makeState({ items: playlist, programDurationSeconds: 350 })
		);
		const start = resolveBroadcastReplayPosition(sequential, 0);
		assert.equal(start.status === 'segment' && start.segment.itemId, 'a');
		const boundary = resolveBroadcastReplayPosition(sequential, 100);
		assert.equal(boundary.status, 'segment');
		if (boundary.status === 'segment') {
			assert.equal(boundary.segment.itemId, 'b');
			assert.equal(boundary.audioPositionSeconds, 0);
		}
		const middle = resolveBroadcastReplayPosition(sequential, 250);
		assert.equal(middle.status === 'segment' && middle.audioPositionSeconds, 150);
		const last = resolveBroadcastReplayPosition(sequential, 349);
		assert.equal(last.status === 'segment' && last.segment.itemId, 'c');
		assert.equal(last.status === 'segment' && last.audioPositionSeconds, 49);
		assert.equal(resolveBroadcastReplayPosition(sequential, 350).status, 'completed');
	});

	it('resolves the single legacy fallback in program time', () => {
		const single = buildBroadcastReplayTimeline(
			makeState({ programDurationSeconds: 120, durationSeconds: 120 })
		);
		const middle = resolveBroadcastReplayPosition(single, 30);
		assert.equal(middle.status, 'segment');
		if (middle.status === 'segment') {
			assert.equal(middle.audioPositionSeconds, 30);
			assert.equal(middle.jumped, false);
		}
		assert.equal(resolveBroadcastReplayPosition(single, 120).status, 'completed');
	});
});

describe('resolveReplayStartProgramTime', () => {
	it('uses unfinished replay progress clamped to program duration', () => {
		assert.equal(
			resolveReplayStartProgramTime(
				{ kind: 'replay', positionSeconds: 42, isCompleted: false },
				100
			),
			42
		);
		assert.equal(
			resolveReplayStartProgramTime(
				{ kind: 'replay', positionSeconds: 150, isCompleted: false },
				100
			),
			100
		);
	});

	it('ignores live and completed progress', () => {
		assert.equal(
			resolveReplayStartProgramTime({ kind: 'live', positionSeconds: 42, isCompleted: false }, 100),
			0
		);
		assert.equal(
			resolveReplayStartProgramTime(
				{ kind: 'replay', positionSeconds: 42, isCompleted: true },
				100
			),
			0
		);
		assert.equal(resolveReplayStartProgramTime(null, 100), 0);
	});

	it('lets an explicit requested program time win and clamps it', () => {
		const progress = { kind: 'replay', positionSeconds: 42, isCompleted: false };
		assert.equal(resolveReplayStartProgramTime(progress, 100, 70), 70);
		assert.equal(resolveReplayStartProgramTime(progress, 100, 700), 100);
		assert.equal(resolveReplayStartProgramTime(progress, 100, 0), 42);
	});
});

describe('replay track metadata', () => {
	const timeline = buildBroadcastReplayTimeline(
		makeState({ items: playlist, segments, programDurationSeconds: 150 })
	);
	const segment = timeline.segments[1];

	it('round-trips segment metadata through a track object', () => {
		const meta = replayTrackMetaForSegment(segment, timeline.programDurationSeconds);
		assert.deepEqual(readBroadcastReplayTrackMeta({ broadcastReplay: meta }), meta);
		assert.equal(
			readBroadcastReplayTrackMeta({ broadcastReplay: { ...meta, segmentId: 'x' } })?.segmentId,
			'x'
		);
	});

	it('rejects missing or malformed metadata', () => {
		assert.equal(readBroadcastReplayTrackMeta(null), null);
		assert.equal(readBroadcastReplayTrackMeta({}), null);
		assert.equal(readBroadcastReplayTrackMeta({ broadcastReplay: [] }), null);
		assert.equal(readBroadcastReplayTrackMeta({ broadcastReplay: { segmentId: '' } }), null);
		assert.equal(
			readBroadcastReplayTrackMeta({
				broadcastReplay: {
					...replayTrackMetaForSegment(segment, 150),
					programEndSeconds: Number.NaN
				}
			}),
			null
		);
		assert.equal(
			readBroadcastReplayTrackMeta({
				broadcastReplay: { ...replayTrackMetaForSegment(segment, 150), programEndSeconds: 0 }
			}),
			null
		);
	});

	it('maps item audio time to program time and clamps both ends', () => {
		const meta = replayTrackMetaForSegment(segment, timeline.programDurationSeconds);
		// s2: program 40..70, audio 10..40
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 10), 40);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 15), 45);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 40), 70);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 5), 40);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, 99), 70);
		assert.equal(broadcastReplayProgramTimeFromAudio(meta, Number.NaN), 40);
	});

	it('creates a replay segment with fallback item indices for official segments', () => {
		const sequential = buildBroadcastReplayTimeline(
			makeState({ items: playlist, programDurationSeconds: 350 })
		);
		const first: BroadcastReplaySegment = sequential.segments[0];
		assert.equal(first.item.id, 'a');
		assert.equal(first.itemIndex, 0);
		assert.equal(first.audioStartSeconds, 0);
	});
});

describe('full broadcast duration after completion', () => {
	it('keeps the endedAt-startedAt window even when the last audio segment ended earlier', () => {
		const startedAt = new Date(START);
		const endedAt = new Date(startedAt.getTime() + 10 * 60 * 60 * 1000);
		const timeline = buildBroadcastReplayTimeline(
			makeState({ items: playlist, segments, programDurationSeconds: 150, startedAt, endedAt })
		);
		assert.equal(timeline.programDurationSeconds, 10 * 60 * 60);
		assert.equal(timeline.segments.at(-1)?.programEndSeconds, 130);
	});
});
