import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	advanceHostPlayback,
	broadcastKind,
	broadcastPlaybackPosition,
	broadcastProgramTime,
	buildBroadcastSequentialTimeline,
	getBroadcastTimelineItems,
	resolveBroadcastTimelineSegment,
	resolveOfficialBroadcastPosition,
	sortBroadcastPlaylist,
	type BroadcastPlaylistItem,
	type BroadcastState,
	type BroadcastTimelineSegment
} from '$lib/broadcasts/domain';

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
		publishedAt: null,
		hostUserId: null,
		hostName: null,
		playbackPositionSeconds: null,
		playbackUpdatedAt: null,
		playbackPlaying: false,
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

describe('broadcastProgramTime', () => {
	it('uses floor(wall-clock seconds since startedAt)', () => {
		assert.equal(broadcastProgramTime(null, START), null);
		assert.equal(
			broadcastProgramTime(
				new Date('2026-01-01T10:00:00.900Z'),
				new Date('2026-01-01T10:00:02.100Z')
			),
			1
		);
		assert.equal(broadcastProgramTime('2026-01-01T10:00:00.000Z', '2026-01-01T10:01:00.999Z'), 60);
	});

	it('clamps time before start to program second zero', () => {
		assert.equal(broadcastProgramTime(START, new Date('2026-01-01T09:59:59.000Z')), 0);
	});
});

describe('official sequential timeline', () => {
	it('lays playlist items back-to-back regardless of stored array order', () => {
		const slots = buildBroadcastSequentialTimeline([playlist[2], playlist[0], playlist[1]]);
		assert.deepEqual(
			slots.map((slot) => [slot.item.id, slot.programStartSeconds, slot.programEndSeconds]),
			[
				['a', 0, 100],
				['b', 100, 300],
				['c', 300, 350]
			]
		);
		assert.deepEqual(
			slots.map((slot) => [slot.audioStartSeconds, slot.audioEndSeconds]),
			[
				[0, 100],
				[0, 200],
				[0, 50]
			]
		);
	});

	it('resolves the item and audio offset at program boundaries', () => {
		assert.equal(resolveOfficialBroadcastPosition(playlist, -5)?.audioPositionSeconds, 0);

		const first = resolveOfficialBroadcastPosition(playlist, 0);
		assert.equal(first?.itemId, 'a');
		assert.equal(first?.audioPositionSeconds, 0);

		const firstEnd = resolveOfficialBroadcastPosition(playlist, 99.5);
		assert.equal(firstEnd?.itemId, 'a');
		assert.equal(firstEnd?.audioPositionSeconds, 99.5);

		const second = resolveOfficialBroadcastPosition(playlist, 100);
		assert.equal(second?.itemId, 'b');
		assert.equal(second?.audioPositionSeconds, 0);

		const secondMiddle = resolveOfficialBroadcastPosition(playlist, 250);
		assert.equal(secondMiddle?.itemId, 'b');
		assert.equal(secondMiddle?.audioPositionSeconds, 150);

		const third = resolveOfficialBroadcastPosition(playlist, 349);
		assert.equal(third?.itemId, 'c');
		assert.equal(third?.audioPositionSeconds, 49);

		assert.equal(resolveOfficialBroadcastPosition(playlist, 350), null);
		assert.equal(resolveOfficialBroadcastPosition(playlist, 10_000), null);
	});

	it('skips zero-duration items at the program start', () => {
		const withZero = [
			makeItem({ id: 'zero', position: 0, durationSeconds: 0 }),
			makeItem({ id: 'real', position: 1, durationSeconds: 30 })
		];
		assert.equal(resolveOfficialBroadcastPosition(withZero, 0)?.itemId, 'real');
	});

	it('sorts items by position', () => {
		assert.deepEqual(
			sortBroadcastPlaylist([playlist[1], playlist[2], playlist[0]]).map((item) => item.id),
			['a', 'b', 'c']
		);
	});
});

describe('broadcast state kind with program duration', () => {
	it('official broadcasts end after the sum of item durations', () => {
		const official = makeState({
			items: playlist,
			currentItemId: 'a',
			programDurationSeconds: 350,
			durationSeconds: 100,
			startedAt: START
		});
		assert.equal(broadcastKind(official, new Date(START.getTime() + 349_000)), 'live');
		assert.equal(broadcastKind(official, new Date(START.getTime() + 350_000)), 'ended');
		assert.equal(
			broadcastKind(
				{ ...official, endedAt: new Date(START.getTime() + 350_000), publishedAt: new Date() },
				new Date(START.getTime() + 350_000)
			),
			'published'
		);
	});

	it('host stays live after the last item until manual end', () => {
		const host = makeState({
			items: playlist,
			currentItemId: 'c',
			programDurationSeconds: 350,
			durationSeconds: 50,
			startedAt: START,
			hostUserId: 'host-1',
			playbackPositionSeconds: 50,
			playbackUpdatedAt: new Date(START.getTime() + 350_000),
			playbackPlaying: false
		});
		assert.equal(broadcastKind(host, new Date(START.getTime() + 999_000)), 'live');
		assert.equal(broadcastKind({ ...host, endedAt: new Date(START.getTime() + 500_000) }), 'ended');
	});
});

describe('legacy fallback without items or segments', () => {
	it('builds a single synthetic playlist item from top-level chapter fields', () => {
		const legacy = makeState({ durationSeconds: 120, programDurationSeconds: 120 });
		const items = getBroadcastTimelineItems(legacy);
		assert.equal(items.length, 1);
		assert.equal(items[0].chapterId, 'chapter-legacy');
		assert.equal(items[0].audioUrl, '/audio/legacy.mp3');
		assert.equal(items[0].durationSeconds, 120);
		assert.equal(resolveOfficialBroadcastPosition(items, 75)?.audioPositionSeconds, 75);
		assert.equal(resolveBroadcastTimelineSegment(legacy.segments, 75), null);
	});

	it('keeps legacy official timing and host playback fields working', () => {
		const legacy = makeState({
			durationSeconds: 120,
			programDurationSeconds: 120,
			startedAt: START
		});
		assert.equal(broadcastKind(legacy, new Date(START.getTime() + 119_000)), 'live');
		assert.equal(broadcastKind(legacy, new Date(START.getTime() + 120_000)), 'ended');

		const legacyHost = makeState({
			durationSeconds: 120,
			programDurationSeconds: 120,
			startedAt: START,
			hostUserId: 'host-1',
			playbackPositionSeconds: 30,
			playbackUpdatedAt: new Date(START.getTime() + 30_000),
			playbackPlaying: true
		});
		assert.equal(broadcastPlaybackPosition(legacyHost, new Date(START.getTime() + 45_000)), 45);
		assert.equal(broadcastKind(legacyHost, new Date(START.getTime() + 200_000)), 'live');
	});

	it('can advance a legacy single item to paused-at-end without segments', () => {
		const items = getBroadcastTimelineItems(makeState({ durationSeconds: 120 }));
		const advance = advanceHostPlayback(
			items,
			{
				startedAt: START,
				currentItemId: null,
				playbackPositionSeconds: 110,
				playbackUpdatedAt: START,
				playbackPlaying: true
			},
			new Date(START.getTime() + 20_000)
		);
		assert.equal(advance.atEnd, true);
		assert.equal(advance.playbackPlaying, false);
		assert.equal(advance.transitions.length, 1);
		assert.equal(advance.transitions[0].toItemId, null);
	});
});

describe('host timeline segments', () => {
	const segments: BroadcastTimelineSegment[] = [
		{
			id: 's1',
			broadcastId: 'b1',
			itemId: 'a',
			programStartSeconds: 0,
			programEndSeconds: 30,
			audioStartSeconds: 0,
			audioEndSeconds: 30,
			createdAt: START
		},
		{
			id: 's2',
			broadcastId: 'b1',
			itemId: 'b',
			programStartSeconds: 40,
			programEndSeconds: 70,
			audioStartSeconds: 10,
			audioEndSeconds: 40,
			createdAt: START
		},
		{
			id: 's3',
			broadcastId: 'b1',
			itemId: 'b',
			programStartSeconds: 80,
			programEndSeconds: null,
			audioStartSeconds: 45,
			audioEndSeconds: null,
			createdAt: START
		}
	];

	it('maps program time to audio offset and returns null inside pause gaps', () => {
		assert.equal(resolveBroadcastTimelineSegment(segments, 15)?.audioPositionSeconds, 15);
		assert.equal(resolveBroadcastTimelineSegment(segments, 35), null);
		assert.equal(resolveBroadcastTimelineSegment(segments, 45)?.audioPositionSeconds, 15);
		assert.equal(resolveBroadcastTimelineSegment(segments, 70), null);
		assert.equal(resolveBroadcastTimelineSegment(segments, 85)?.audioPositionSeconds, 50);
		assert.equal(resolveBroadcastTimelineSegment(segments, 30), null);
		assert.equal(resolveBroadcastTimelineSegment(segments, 40)?.segment.id, 's2');
	});
});

describe('host auto-transition across playlist items', () => {
	it('switches to the next item after the current audio is exhausted', () => {
		const advance = advanceHostPlayback(
			playlist,
			{
				startedAt: START,
				currentItemId: 'a',
				playbackPositionSeconds: 90,
				playbackUpdatedAt: new Date(START.getTime() + 30_000),
				playbackPlaying: true
			},
			new Date(START.getTime() + 50_000)
		);
		assert.equal(advance.changed, true);
		assert.equal(advance.atEnd, false);
		assert.equal(advance.currentItemId, 'b');
		assert.equal(advance.currentItemIndex, 1);
		assert.equal(advance.playbackPlaying, true);
		assert.equal(advance.playbackPositionSeconds, 0);
		assert.equal(advance.playbackUpdatedAt.toISOString(), '2026-01-01T10:00:40.000Z');
		assert.deepEqual(
			advance.transitions.map((transition) => ({
				from: transition.fromItemId,
				to: transition.toItemId,
				programSeconds: transition.programSeconds,
				audioEndSeconds: transition.audioEndSeconds,
				audioStartSeconds: transition.audioStartSeconds
			})),
			[{ from: 'a', to: 'b', programSeconds: 40, audioEndSeconds: 100, audioStartSeconds: 0 }]
		);
		const resolved = broadcastPlaybackPosition(
			makeState({
				items: playlist,
				currentItemId: advance.currentItemId,
				durationSeconds: 200,
				playbackPositionSeconds: advance.playbackPositionSeconds,
				playbackUpdatedAt: advance.playbackUpdatedAt,
				playbackPlaying: advance.playbackPlaying
			}),
			new Date(START.getTime() + 50_000)
		);
		assert.equal(resolved, 10);
	});

	it('processes several boundaries in one wall-clock jump', () => {
		const shortItems = [
			makeItem({ id: 'x', position: 0, durationSeconds: 60 }),
			makeItem({ id: 'y', position: 1, durationSeconds: 60 }),
			makeItem({ id: 'z', position: 2, durationSeconds: 60 })
		];
		const advance = advanceHostPlayback(
			shortItems,
			{
				startedAt: START,
				currentItemId: 'x',
				playbackPositionSeconds: 0,
				playbackUpdatedAt: START,
				playbackPlaying: true
			},
			new Date(START.getTime() + 140_000)
		);
		assert.equal(advance.currentItemId, 'z');
		assert.equal(advance.playbackPositionSeconds, 0);
		assert.equal(advance.playbackUpdatedAt.toISOString(), '2026-01-01T10:02:00.000Z');
		assert.deepEqual(
			advance.transitions.map((transition) => [
				transition.fromItemId,
				transition.toItemId,
				transition.programSeconds
			]),
			[
				['x', 'y', 60],
				['y', 'z', 120]
			]
		);
	});

	it('moves exactly at an item boundary and keeps playing', () => {
		const advance = advanceHostPlayback(
			playlist,
			{
				startedAt: START,
				currentItemId: 'a',
				playbackPositionSeconds: 0,
				playbackUpdatedAt: START,
				playbackPlaying: true
			},
			new Date(START.getTime() + 100_000)
		);
		assert.equal(advance.currentItemId, 'b');
		assert.equal(advance.playbackPlaying, true);
		assert.equal(advance.playbackPositionSeconds, 0);
		assert.equal(advance.playbackUpdatedAt.toISOString(), '2026-01-01T10:01:40.000Z');
		assert.equal(advance.transitions.length, 1);
		assert.equal(advance.transitions[0].programSeconds, 100);
	});

	it('pauses at the end of the last item instead of ending the broadcast', () => {
		const shortItems = [
			makeItem({ id: 'a', position: 0, durationSeconds: 60 }),
			makeItem({ id: 'b', position: 1, durationSeconds: 30 })
		];
		const advance = advanceHostPlayback(
			shortItems,
			{
				startedAt: START,
				currentItemId: 'b',
				playbackPositionSeconds: 20,
				playbackUpdatedAt: new Date(START.getTime() + 60_000),
				playbackPlaying: true
			},
			new Date(START.getTime() + 85_000)
		);
		assert.equal(advance.atEnd, true);
		assert.equal(advance.changed, true);
		assert.equal(advance.currentItemId, 'b');
		assert.equal(advance.playbackPlaying, false);
		assert.equal(advance.playbackPositionSeconds, 30);
		assert.equal(advance.playbackUpdatedAt.toISOString(), '2026-01-01T10:01:10.000Z');
		assert.equal(advance.transitions.length, 1);
		assert.equal(advance.transitions[0].toItemId, null);
		assert.equal(advance.transitions[0].programSeconds, 70);
		assert.equal(advance.transitions[0].audioEndSeconds, 30);
	});

	it('does not advance while paused or when nothing changed', () => {
		const paused = advanceHostPlayback(
			playlist,
			{
				startedAt: START,
				currentItemId: 'a',
				playbackPositionSeconds: 30,
				playbackUpdatedAt: START,
				playbackPlaying: false
			},
			new Date(START.getTime() + 500_000)
		);
		assert.equal(paused.changed, false);
		assert.equal(paused.currentItemId, 'a');
		assert.equal(paused.playbackPositionSeconds, 30);
		assert.equal(paused.playbackPlaying, false);
		assert.deepEqual(paused.transitions, []);

		const midway = advanceHostPlayback(
			playlist,
			{
				startedAt: START,
				currentItemId: 'a',
				playbackPositionSeconds: 10,
				playbackUpdatedAt: START,
				playbackPlaying: true
			},
			new Date(START.getTime() + 20_000)
		);
		assert.equal(midway.changed, false);
		assert.equal(midway.currentItemId, 'a');
		assert.equal(midway.playbackUpdatedAt.toISOString(), START.toISOString());
	});
});
