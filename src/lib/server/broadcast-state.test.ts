import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	BroadcastPlaylistItem,
	BroadcastState,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';
import {
	closeOpenBroadcastSegment,
	resolveBroadcastSegmentClose,
	type BroadcastExecutor
} from '$lib/server/broadcast-state';

const startedAt = new Date('2026-01-01T10:00:00Z');

const base: BroadcastState = {
	id: 'b1',
	items: [],
	currentItemId: null,
	programDurationSeconds: 3600,
	segments: [],
	chapterId: 'c1',
	title: 'Test',
	description: null,
	coverUrl: null,
	coverBlurhash: null,
	volumeBlurhash: null,
	scheduledStartAt: new Date('2026-01-01T10:00:00Z'),
	startedAt: null,
	endedAt: null,
	saveRecording: true,
	publishAfterEnd: true,
	chatEnabled: true,
	autoStart: true,
	publishedAt: null,
	versionId: 'default',
	versionTitle: null,
	hostUserId: null,
	hostName: null,
	playbackPositionSeconds: null,
	playbackUpdatedAt: null,
	playbackPlaying: false,
	playbackRate: 1,
	activeIllustrationId: null,
	chapterTitle: 'Chapter',
	volumeTitle: 'Volume',
	bookTitle: 'Book',
	audioUrl: '/audio.mp3',
	durationSeconds: 3600,
	volumeId: 'v1',
	bookId: 'book1'
};

function playlistItem(
	id: string,
	position: number,
	durationSeconds: number
): BroadcastPlaylistItem {
	return {
		id,
		broadcastId: 'b1',
		position,
		chapterId: 'c-' + id,
		versionId: 'default',
		title: id,
		chapterNumber: position + 1,
		volumeId: 'v1',
		volumeTitle: 'Volume',
		bookId: 'book1',
		bookTitle: 'Book',
		audioUrl: '/audio.mp3',
		durationSeconds,
		createdAt: new Date('2026-01-01T09:00:00Z')
	};
}

function openSegment(): BroadcastTimelineSegment {
	return {
		id: 's1',
		broadcastId: 'b1',
		itemId: 'i1',
		programStartSeconds: 0,
		programEndSeconds: null,
		audioStartSeconds: 0,
		audioEndSeconds: null,
		playbackRate: 1,
		createdAt: startedAt
	};
}

function stubExecutor() {
	const updates: Array<{ set: unknown }> = [];
	const executor = {
		update: () => ({
			set: (value: unknown) => {
				updates.push({ set: value });
				return { where: async () => undefined };
			}
		})
	} as unknown as BroadcastExecutor;
	return { executor, updates };
}

describe('resolveBroadcastSegmentClose', () => {
	it('uses the host playback cursor (rate-aware) and clamps to the broadcast duration', () => {
		const at = new Date(startedAt.getTime() + 20_000);
		const hostState: BroadcastState = {
			...base,
			startedAt,
			hostUserId: 'host-1',
			durationSeconds: 100,
			playbackPositionSeconds: 30,
			playbackUpdatedAt: new Date(startedAt.getTime() + 10_000),
			playbackPlaying: true,
			playbackRate: 2
		};
		assert.deepEqual(resolveBroadcastSegmentClose(hostState, at), {
			programSeconds: 20,
			audioEndSeconds: 50
		});
		assert.deepEqual(
			resolveBroadcastSegmentClose(
				{
					...hostState,
					playbackPositionSeconds: 95,
					playbackUpdatedAt: new Date(startedAt.getTime() + 15_000)
				},
				at
			),
			{ programSeconds: 20, audioEndSeconds: 100 }
		);
	});

	it('follows the official playlist position and falls back to the item boundary', () => {
		const official: BroadcastState = {
			...base,
			startedAt,
			durationSeconds: 100,
			items: [playlistItem('i1', 0, 100), playlistItem('i2', 1, 50)]
		};
		assert.deepEqual(
			resolveBroadcastSegmentClose(official, new Date(startedAt.getTime() + 42_900)),
			{ programSeconds: 42, audioEndSeconds: 42 }
		);
		assert.deepEqual(
			resolveBroadcastSegmentClose(official, new Date(startedAt.getTime() + 120_000)),
			{ programSeconds: 120, audioEndSeconds: 20 }
		);
		assert.deepEqual(
			resolveBroadcastSegmentClose(official, new Date(startedAt.getTime() + 200_000)),
			{ programSeconds: 200, audioEndSeconds: 100 }
		);
	});

	it('uses program time for legacy broadcasts without playlist items', () => {
		assert.deepEqual(
			resolveBroadcastSegmentClose(
				{ ...base, startedAt, durationSeconds: 30 },
				new Date(startedAt.getTime() + 45_000)
			),
			{ programSeconds: 45, audioEndSeconds: 30 }
		);
		assert.deepEqual(
			resolveBroadcastSegmentClose(
				{ ...base, startedAt, durationSeconds: 300 },
				new Date(startedAt.getTime() + 10_000)
			),
			{ programSeconds: 10, audioEndSeconds: 10 }
		);
	});

	it('returns zeroed timing when the broadcast has not started', () => {
		assert.deepEqual(resolveBroadcastSegmentClose(base, new Date(startedAt.getTime() + 5000)), {
			programSeconds: 0,
			audioEndSeconds: 0
		});
	});
});

describe('closeOpenBroadcastSegment', () => {
	it('closes only the open segment through the caller executor', async () => {
		const { executor, updates } = stubExecutor();
		const at = new Date(startedAt.getTime() + 20_000);
		const hostState: BroadcastState = {
			...base,
			startedAt,
			hostUserId: 'host-1',
			durationSeconds: 100,
			playbackPositionSeconds: 40,
			playbackUpdatedAt: startedAt,
			playbackPlaying: false,
			segments: [openSegment()]
		};
		const timing = await closeOpenBroadcastSegment(hostState, at, executor);
		assert.deepEqual(timing, { programSeconds: 20, audioEndSeconds: 40 });
		assert.deepEqual(updates, [{ set: { programEndSeconds: 20, audioEndSeconds: 40 } }]);
	});

	it('does not write without an open segment or a start time', async () => {
		const { executor, updates } = stubExecutor();
		const at = new Date(startedAt.getTime() + 20_000);
		await closeOpenBroadcastSegment({ ...base, startedAt, segments: [] }, at, executor);
		await closeOpenBroadcastSegment(
			{ ...base, startedAt: null, segments: [openSegment()] },
			at,
			executor
		);
		assert.equal(updates.length, 0);
	});
});
