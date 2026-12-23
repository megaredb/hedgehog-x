import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	broadcastReplayDownloadKey,
	collectBroadcastReplayAudioFiles,
	computeBroadcastReplayRevision,
	createBroadcastReplaySnapshot,
	isBroadcastReplayDownloadKey,
	isBroadcastReplaySnapshotOutdated,
	restoreBroadcastReplayMessages,
	restoreBroadcastReplayState
} from '$lib/entities/broadcast/replay-snapshot';
import { buildBroadcastReplayTimeline } from '$lib/entities/broadcast/replay';
import type {
	BroadcastChatMessage,
	BroadcastPlaylistItem,
	BroadcastState,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';

const START = new Date('2026-02-01T18:00:00.000Z');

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
		createdAt: new Date('2026-01-31T00:00:00.000Z'),
		...overrides
	};
}

const playlist: BroadcastPlaylistItem[] = [
	makeItem({ id: 'a', position: 0, durationSeconds: 100 }),
	makeItem({ id: 'b', position: 1, durationSeconds: 200, versionId: 'old' }),
	makeItem({ id: 'c', position: 2, durationSeconds: 50 }),
	makeItem({ id: 'never-aired', position: 3, durationSeconds: 500 })
];

function seg(
	id: string,
	itemId: string,
	programStartSeconds: number,
	programEndSeconds: number,
	audioStartSeconds: number,
	audioEndSeconds: number,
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
	seg('s2', 'b', 40, 70, 10, 40, 1.5),
	seg('s3', 'b', 80, 100, 45, 65, 1.5),
	seg('s4', 'c', 110, 130, 0, 20)
];

function makeState(overrides: Partial<BroadcastState> = {}): BroadcastState {
	return {
		id: 'b1',
		items: playlist,
		currentItemId: 'c',
		programDurationSeconds: 650,
		segments,
		chapterId: 'chapter-a',
		title: 'Replay title',
		description: 'Replay description',
		coverUrl: '/cover.webp',
		coverBlurhash: null,
		volumeBlurhash: null,
		scheduledStartAt: START,
		startedAt: new Date('2026-02-01T18:00:05.000Z'),
		endedAt: new Date('2026-02-01T18:10:00.000Z'),
		saveRecording: true,
		publishAfterEnd: true,
		chatEnabled: true,
		autoStart: true,
		chatSlowModeSeconds: 0,
		pinnedMessageId: 'm2',
		publishedAt: new Date('2026-02-01T18:11:00.000Z'),
		hostUserId: null,
		hostName: null,
		playbackPositionSeconds: null,
		playbackUpdatedAt: null,
		playbackPlaying: false,
		playbackRate: 1,
		activeIllustrationId: null,
		versionId: 'default',
		versionTitle: null,
		chapterTitle: 'Chapter A',
		volumeTitle: 'Volume',
		bookTitle: 'Book',
		audioUrl: '/audio/a.mp3',
		durationSeconds: 100,
		volumeId: 'v1',
		bookId: 'bk1',
		...overrides
	};
}

const rawMessages: BroadcastChatMessage<Date | string>[] = [
	{
		id: 'm1',
		userId: 'u1',
		name: 'Listener',
		role: 'user',
		avatar: null,
		body: 'Hello',
		createdAt: new Date('2026-02-01T18:01:05.000Z'),
		offsetSeconds: 60,
		subscription: 'active',
		reactions: { '🔥': 2 },
		taggedIllustrationIds: ['cover']
	},
	{
		id: 'm2',
		userId: null,
		name: 'Guest',
		avatar: null,
		body: 'Pinned',
		createdAt: '2026-02-01T18:03:00.000Z',
		offsetSeconds: 180,
		subscription: 'none',
		myReaction: '👍'
	}
];

describe('replay snapshot', () => {
	it('serializes dates, messages, pinned message and audio files', () => {
		const state = makeState();
		const snapshot = createBroadcastReplaySnapshot({
			broadcast: state,
			messages: rawMessages,
			pinnedMessage: {
				id: 'm2',
				userId: null,
				name: 'Guest',
				body: 'Pinned',
				createdAt: '2026-02-01T18:03:00.000Z'
			},
			savedAt: 12345,
			url: '/broadcasts/b1'
		});
		assert.equal(snapshot.broadcastId, 'b1');
		assert.equal(snapshot.savedAt, 12345);
		assert.equal(snapshot.url, '/broadcasts/b1');
		assert.equal(snapshot.broadcast.startedAt, '2026-02-01T18:00:05.000Z');
		assert.equal(snapshot.broadcast.scheduledStartAt, START.toISOString());
		assert.equal(snapshot.broadcast.title, 'Replay title');
		assert.equal(snapshot.items.length, playlist.length);
		assert.equal(snapshot.items[0].createdAt, '2026-01-31T00:00:00.000Z');
		assert.equal(snapshot.segments.length, segments.length);
		assert.equal(snapshot.segments[1].playbackRate, 1.5);
		assert.equal(snapshot.messages[0].createdAt, '2026-02-01T18:01:05.000Z');
		assert.deepEqual(snapshot.messages[0].reactions, { '🔥': 2 });
		assert.deepEqual(snapshot.messages[0].taggedIllustrationIds, ['cover']);
		assert.equal(snapshot.messages[1].createdAt, '2026-02-01T18:03:00.000Z');
		assert.equal(snapshot.messages[1].myReaction, '👍');
		assert.equal(snapshot.pinnedMessage?.id, 'm2');
		assert.match(snapshot.revision, /^replay-v1-[0-9a-f]{16}$/);
		assert.deepEqual(
			snapshot.audioFiles.map((file) => file.key),
			['chapter-a', 'chapter-b::old', 'chapter-c']
		);
		assert.equal(snapshot.audioFiles[1].audioUrl, '/audio/b.mp3');
	});

	it('restores BroadcastState and timeline from the snapshot', () => {
		const state = makeState();
		const snapshot = createBroadcastReplaySnapshot({ broadcast: state, messages: rawMessages });
		const restored = restoreBroadcastReplayState(snapshot);
		assert.ok(restored.scheduledStartAt instanceof Date);
		assert.equal(restored.scheduledStartAt.getTime(), state.scheduledStartAt.getTime());
		assert.equal(restored.startedAt?.getTime(), state.startedAt?.getTime());
		assert.equal(restored.publishedAt?.getTime(), state.publishedAt?.getTime());
		assert.equal(restored.programDurationSeconds, state.programDurationSeconds);
		assert.deepEqual(restored.items, snapshot.items);
		assert.deepEqual(restored.segments, snapshot.segments);
		const originalTimeline = buildBroadcastReplayTimeline(state);
		const restoredTimeline = buildBroadcastReplayTimeline(restored);
		assert.deepEqual(
			restoredTimeline.segments.map((segment) => [
				segment.id,
				segment.itemId,
				segment.programStartSeconds,
				segment.programEndSeconds,
				segment.audioStartSeconds,
				segment.audioEndSeconds,
				segment.playbackRate
			]),
			originalTimeline.segments.map((segment) => [
				segment.id,
				segment.itemId,
				segment.programStartSeconds,
				segment.programEndSeconds,
				segment.audioStartSeconds,
				segment.audioEndSeconds,
				segment.playbackRate
			])
		);
		assert.equal(restoredTimeline.programDurationSeconds, originalTimeline.programDurationSeconds);
		assert.equal(computeBroadcastReplayRevision(snapshot), snapshot.revision);
		assert.equal(computeBroadcastReplayRevision(restored), snapshot.revision);
	});

	it('restores chat messages with safe reaction/illustration defaults', () => {
		const snapshot = createBroadcastReplaySnapshot({
			broadcast: makeState(),
			messages: rawMessages
		});
		const messages = restoreBroadcastReplayMessages(snapshot);
		assert.equal(messages.length, 2);
		assert.deepEqual(messages[1].taggedIllustrationIds, []);
		assert.deepEqual(messages[1].reactions, {});
		assert.equal(messages[0].createdAt, '2026-02-01T18:01:05.000Z');
	});

	it('keeps revision stable across Date vs ISO input and volatile fields', () => {
		const state = makeState();
		const revision = computeBroadcastReplayRevision(state);
		const serialized = JSON.parse(JSON.stringify(state)) as BroadcastState;
		assert.equal(computeBroadcastReplayRevision(serialized), revision);
		assert.equal(
			computeBroadcastReplayRevision(
				makeState({
					playbackPositionSeconds: 42,
					playbackUpdatedAt: new Date('2026-02-02T00:00:00.000Z'),
					playbackPlaying: true,
					activeIllustrationId: 'cover',
					chatSlowModeSeconds: 30
				})
			),
			revision
		);
	});

	it('changes revision when state, items or segments affecting playback change', () => {
		const state = makeState();
		const revision = computeBroadcastReplayRevision(state);
		assert.notEqual(computeBroadcastReplayRevision(makeState({ title: 'Other' })), revision);
		assert.notEqual(
			computeBroadcastReplayRevision(
				makeState({
					items: [
						makeItem({ id: 'a', position: 0, durationSeconds: 100, audioUrl: '/other.mp3' }),
						...playlist.slice(1)
					]
				})
			),
			revision
		);
		assert.notEqual(
			computeBroadcastReplayRevision(
				makeState({ segments: [seg('s1', 'a', 0, 30, 0, 31), ...segments.slice(1)] })
			),
			revision
		);
		assert.notEqual(
			computeBroadcastReplayRevision(
				makeState({ segments: [seg('s1', 'a', 0, 30, 0, 30, 0.75), ...segments.slice(1)] })
			),
			revision
		);
		assert.notEqual(
			computeBroadcastReplayRevision(makeState({ segments: segments.slice(0, 3) })),
			revision
		);
		const snapshot = createBroadcastReplaySnapshot({ broadcast: state, messages: [] });
		assert.equal(isBroadcastReplaySnapshotOutdated(snapshot, state), false);
		assert.equal(isBroadcastReplaySnapshotOutdated(snapshot, makeState({ title: 'Other' })), true);
	});
});

describe('replay audio file mapping', () => {
	it('deduplicates repeated items and ignores planned chapters that never aired', () => {
		const files = collectBroadcastReplayAudioFiles(makeState());
		assert.deepEqual(
			files.map((file) => file.key),
			['chapter-a', 'chapter-b::old', 'chapter-c']
		);
		assert.equal(
			files.some((file) => file.chapterId === 'chapter-never-aired'),
			false
		);
	});

	it('uses the legacy single-item fallback when a broadcast has no playlist rows', () => {
		const files = collectBroadcastReplayAudioFiles(
			makeState({
				items: [],
				segments: [],
				currentItemId: null,
				chapterId: 'legacy-chapter',
				versionId: 'voice',
				audioUrl: '/audio/legacy.mp3',
				chapterTitle: 'Legacy chapter',
				durationSeconds: 300
			})
		);
		assert.equal(files.length, 1);
		assert.equal(files[0].key, 'legacy-chapter::voice');
		assert.equal(files[0].audioUrl, '/audio/legacy.mp3');
	});

	it('maps sequential fallback items when a multi-item replay has no segments', () => {
		const files = collectBroadcastReplayAudioFiles(
			makeState({ segments: [], programDurationSeconds: 650 })
		);
		assert.deepEqual(
			files.map((file) => file.key),
			['chapter-a', 'chapter-b::old', 'chapter-c', 'chapter-never-aired']
		);
	});

	it('builds a collision-free downloads key', () => {
		const key = broadcastReplayDownloadKey('b1');
		assert.equal(key, 'broadcast-replay:b1');
		assert.equal(isBroadcastReplayDownloadKey(key), true);
		assert.equal(isBroadcastReplayDownloadKey('chapter-a'), false);
	});
});
