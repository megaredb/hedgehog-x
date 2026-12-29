import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	broadcastProgramBarBadge,
	broadcastProgramBarLocalTime,
	broadcastProgramBarTime,
	buildBroadcastLiveProgramBar,
	buildBroadcastReplayProgramBar,
	findBroadcastProgramBarRun,
	getBroadcastProgramBarRuns,
	readBroadcastProgramBar,
	resolveBroadcastLiveProgramSeek
} from '$lib/entities/broadcast/program-bar';
import {
	buildBroadcastReplayTimeline,
	replayTrackMetaForSegment
} from '$lib/entities/broadcast/replay';
import type {
	BroadcastPlaylistItem,
	BroadcastState,
	BroadcastTimelineSegment
} from '$lib/entities/broadcast/domain';

const START = new Date('2026-01-01T10:00:00.000Z');

function item(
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

const playlist = [
	item({ id: 'a', position: 0, durationSeconds: 100 }),
	item({ id: 'b', position: 1, durationSeconds: 200 }),
	item({ id: 'c', position: 2, durationSeconds: 50 })
];

function state(overrides: Partial<BroadcastState> = {}): BroadcastState {
	return {
		id: 'b1',
		items: playlist,
		currentItemId: 'a',
		programDurationSeconds: 350,
		segments: [],
		chapterId: 'chapter-a',
		title: 'Broadcast',
		description: null,
		coverUrl: null,
		coverBlurhash: null,
		volumeBlurhash: null,
		scheduledStartAt: START,
		startedAt: START,
		endedAt: null,
		saveRecording: true,
		publishAfterEnd: true,
		chatEnabled: true,
		autoStart: true,
		publishedAt: null,
		hostUserId: 'host-1',
		hostName: 'Host',
		playbackPositionSeconds: 0,
		playbackUpdatedAt: START,
		playbackPlaying: true,
		playbackRate: 1,
		activeIllustrationId: null,
		versionId: 'default',
		versionTitle: null,
		chapterTitle: 'Item a',
		volumeTitle: 'Volume',
		bookTitle: 'Book',
		audioUrl: '/audio/a.mp3',
		durationSeconds: 100,
		volumeId: 'v1',
		bookId: 'bk1',
		...overrides
	};
}

function segment(
	id: string,
	itemId: string,
	programStartSeconds: number,
	programEndSeconds: number,
	audioStartSeconds: number,
	audioEndSeconds: number,
	playbackRate: number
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

describe('live program bar', () => {
	it('builds a planned scale over all playlist items', () => {
		const bar = buildBroadcastLiveProgramBar(state(), { canSeek: true });
		assert.equal(bar.mode, 'live');
		assert.equal(bar.programDurationSeconds, 350);
		assert.equal(bar.canSeek, true);
		assert.deepEqual(
			bar.items?.map((entry) => [
				entry.id,
				entry.itemIndex,
				entry.programStartSeconds,
				entry.programEndSeconds,
				entry.durationSeconds
			]),
			[
				['a', 0, 0, 100, 100],
				['b', 1, 100, 300, 200],
				['c', 2, 300, 350, 50]
			]
		);
		assert.equal(bar.segments?.length, 0);
	});

	it('maps item-local audio time to live program time', () => {
		const bar = buildBroadcastLiveProgramBar(state());
		assert.equal(broadcastProgramBarTime(bar, 50, { itemId: 'a' }), 50);
		assert.equal(broadcastProgramBarTime(bar, 25, { itemId: 'b' }), 125);
		assert.equal(broadcastProgramBarTime(bar, 999, { itemId: 'b' }), 300);
		assert.equal(broadcastProgramBarTime(bar, 999, { itemId: 'c' }), 350);
		assert.equal(broadcastProgramBarTime(bar, -5, { itemId: 'a' }), 0);
	});

	it('maps a live program seek to item + local audio time at boundaries', () => {
		assert.deepEqual(
			(() => {
				const target = resolveBroadcastLiveProgramSeek(state(), 150);
				return target
					? [target.itemId, target.programTimeSeconds, target.audioPositionSeconds]
					: null;
			})(),
			['b', 150, 50]
		);
		const boundary = resolveBroadcastLiveProgramSeek(state(), 100);
		assert.equal(boundary?.itemId, 'b');
		assert.equal(boundary?.audioPositionSeconds, 0);
		const start = resolveBroadcastLiveProgramSeek(state(), -10);
		assert.equal(start?.itemId, 'a');
		assert.equal(start?.audioPositionSeconds, 0);
		const end = resolveBroadcastLiveProgramSeek(state(), 999);
		assert.equal(end?.itemId, 'c');
		assert.equal(end?.audioPositionSeconds, 50);
		assert.equal(end?.programTimeSeconds, 350);
	});

	it('falls back to the synthetic single legacy item', () => {
		const legacy = state({
			items: [],
			currentItemId: null,
			programDurationSeconds: 120,
			durationSeconds: 120,
			chapterId: 'chapter-legacy',
			audioUrl: '/audio/legacy.mp3',
			chapterTitle: 'Legacy'
		});
		const bar = buildBroadcastLiveProgramBar(legacy);
		assert.equal(bar.items?.length, 1);
		assert.equal(bar.programDurationSeconds, 120);
		assert.equal(broadcastProgramBarTime(bar, 30), 30);
		const target = resolveBroadcastLiveProgramSeek(legacy, 45);
		assert.equal(target?.audioPositionSeconds, 45);
	});

	it('derives runs, active run and last-run fallback', () => {
		const bar = buildBroadcastLiveProgramBar(state());
		const runs = getBroadcastProgramBarRuns(bar);
		assert.equal(runs.length, 3);
		assert.deepEqual(
			runs.map((run) => [run.kind, run.itemIndex, run.programStartSeconds, run.programEndSeconds]),
			[
				['item', 0, 0, 100],
				['item', 1, 100, 300],
				['item', 2, 300, 350]
			]
		);
		assert.equal(findBroadcastProgramBarRun(runs, 120)?.itemId, 'b');
		assert.equal(findBroadcastProgramBarRun(runs, 350)?.itemId, 'c');
		assert.equal(findBroadcastProgramBarRun([], 10), null);
	});

	it('tracks chapter audio starts so tooltip local time is chapter-local', () => {
		const bar = buildBroadcastLiveProgramBar(state());
		const runs = getBroadcastProgramBarRuns(bar);
		assert.equal(bar.items?.[1].audioStartSeconds, 0);
		assert.deepEqual(
			runs.map((run) => run.audioStartSeconds),
			[0, 0, 0]
		);
		assert.equal(broadcastProgramBarLocalTime(runs[0], 40), 40);
		assert.equal(broadcastProgramBarLocalTime(runs[1], 125), 25);
		assert.equal(broadcastProgramBarLocalTime(runs[1], 999), 200);
		assert.equal(broadcastProgramBarLocalTime(runs[1], 0), 0);
	});
});

describe('replay program bar', () => {
	const segments = [segment('s1', 'a', 0, 30, 0, 30, 1), segment('s2', 'b', 40, 70, 10, 55, 1.5)];

	it('builds actual segments and derives pause gaps', () => {
		const timeline = buildBroadcastReplayTimeline(state({ segments, programDurationSeconds: 100 }));
		const bar = buildBroadcastReplayProgramBar(timeline, 'b1');
		assert.equal(bar.mode, 'replay');
		assert.equal(bar.canSeek, true);
		assert.equal(bar.programDurationSeconds, 70);
		assert.equal(bar.segments?.length, 2);
		assert.equal(bar.segments?.[1].playbackRate, 1.5);
		const runs = getBroadcastProgramBarRuns(bar);
		assert.deepEqual(
			runs.map((run) => [
				run.kind,
				run.programStartSeconds,
				run.programEndSeconds,
				run.playbackRate
			]),
			[
				['item', 0, 30, 1],
				['gap', 30, 40, 1],
				['item', 40, 70, 1.5]
			]
		);
		assert.equal(findBroadcastProgramBarRun(runs, 35)?.kind, 'gap');
		assert.equal(findBroadcastProgramBarRun(runs, 50)?.id, 'seg:s2');
	});

	it('converts program time to chapter-local time at the replay rate', () => {
		const timeline = buildBroadcastReplayTimeline(state({ segments, programDurationSeconds: 100 }));
		const bar = buildBroadcastReplayProgramBar(timeline, 'b1');
		const runs = getBroadcastProgramBarRuns(bar);
		assert.deepEqual(
			runs.map((run) => [run.kind, run.audioStartSeconds]),
			[
				['item', 0],
				['gap', 0],
				['item', 10]
			]
		);
		const s2 = runs.find((run) => run.id === 'seg:s2');
		assert.ok(s2);
		assert.equal(broadcastProgramBarLocalTime(s2, 40), 10);
		assert.equal(broadcastProgramBarLocalTime(s2, 50), 25);
		assert.equal(broadcastProgramBarLocalTime(s2, 70), 55);
		assert.equal(broadcastProgramBarLocalTime(s2, 999), 55);
		const gap = runs.find((run) => run.kind === 'gap');
		assert.ok(gap);
		assert.equal(broadcastProgramBarLocalTime(gap, 35), 0);
	});

	it('maps replay audio time to program time using segment rate', () => {
		const timeline = buildBroadcastReplayTimeline(state({ segments, programDurationSeconds: 100 }));
		const bar = buildBroadcastReplayProgramBar(timeline, 'b1');
		const meta = replayTrackMetaForSegment(timeline.segments[1], 70);
		// s2: program 40..70, audio 10..55, rate 1.5 -> audio 25 = program 50.
		assert.equal(broadcastProgramBarTime(bar, 25, { replayMeta: meta }), 50);
		assert.equal(broadcastProgramBarTime(bar, 0, { replayMeta: meta }), 40);
		// At the last segment's audio end the whole recording is completed (no trailing gap).
		assert.equal(broadcastProgramBarTime(bar, 55, { replayMeta: meta }), 70);
		assert.equal(broadcastProgramBarTime(bar, 999, { replayMeta: meta }), 70);
		assert.equal(broadcastProgramBarTime(bar, 20), 20);
	});

	it('validates and round-trips program bar metadata', () => {
		const live = buildBroadcastLiveProgramBar(state(), { canSeek: true });
		const replay = buildBroadcastReplayProgramBar(
			buildBroadcastReplayTimeline(state({ segments, programDurationSeconds: 100 })),
			'b1'
		);
		assert.deepEqual(readBroadcastProgramBar({ broadcastProgramBar: live }), live);
		assert.deepEqual(readBroadcastProgramBar({ broadcastProgramBar: replay }), replay);
		assert.equal(readBroadcastProgramBar(null), null);
		assert.equal(readBroadcastProgramBar({}), null);
		assert.equal(readBroadcastProgramBar({ broadcastProgramBar: { mode: 'wrong' } }), null);
		assert.equal(readBroadcastProgramBar({ broadcastProgramBar: { ...live, items: [] } }), null);
		assert.equal(
			readBroadcastProgramBar({ broadcastProgramBar: { ...replay, segments: [] } }),
			null
		);
		const repaired = readBroadcastProgramBar({
			broadcastProgramBar: {
				...replay,
				canSeek: 'yes',
				segments: [...(replay.segments ?? []), { bad: true }]
			}
		});
		assert.equal(repaired?.canSeek, false);
		assert.equal(repaired?.segments?.length, replay.segments?.length);
	});

	it('defaults audioStartSeconds to 0 for program bars saved before local time', () => {
		const live = buildBroadcastLiveProgramBar(state(), { canSeek: true });
		const legacyLive = {
			...live,
			items: live.items?.map((entry) => ({ ...entry, audioStartSeconds: undefined }))
		};
		assert.equal(
			readBroadcastProgramBar({ broadcastProgramBar: legacyLive })?.items?.[1].audioStartSeconds,
			0
		);
	});
});

describe('program bar tooltip helpers', () => {
	it('derives a compact chapter badge from the run title', () => {
		assert.equal(broadcastProgramBarBadge('Глава 3. Замешательство и понимание'), 'Глава 3');
		assert.equal(broadcastProgramBarBadge('Глава 3.5. Продолжение'), 'Глава 3.5');
		assert.equal(broadcastProgramBarBadge('Гл. 7 — Финал'), 'Глава 7');
		assert.equal(broadcastProgramBarBadge('Пролог. Начало'), 'Пролог');
		assert.equal(broadcastProgramBarBadge('Интерлюдия'), 'Интерлюдия');
		assert.equal(broadcastProgramBarBadge(''), '');
	});

	it('keeps non-chapter titles short instead of showing the full title', () => {
		const title = 'Очень длинное название без номера главы';
		const badge = broadcastProgramBarBadge(title);
		assert.ok(badge.length <= 17);
		assert.ok(badge.endsWith('…'));
		assert.notEqual(badge, title);
		assert.equal(broadcastProgramBarBadge('Короткое'), 'Короткое');
	});
});

describe('historical live program bar', () => {
	const segments = [segment('s1', 'a', 0, 30, 0, 30, 1), segment('s2', 'b', 40, 70, 10, 55, 1.5)];

	it('uses actual segments, keeps pause gaps and stretches to now', () => {
		const live = state({ segments, programDurationSeconds: 100 });
		const bar = buildBroadcastLiveProgramBar(live, {
			canSeek: true,
			nowMs: START.getTime() + 100_000 * 1000
		});
		assert.equal(bar.mode, 'live');
		assert.equal(bar.segments?.length, 2);
		assert.equal(bar.programDurationSeconds, 100_000);
		const runs = getBroadcastProgramBarRuns(bar);
		assert.deepEqual(
			runs.map((run) => [run.kind, run.programStartSeconds, run.programEndSeconds]),
			[
				['item', 0, 30],
				['gap', 30, 40],
				['item', 40, 70],
				['gap', 70, 100_000]
			]
		);
	});

	it('maps audio to historical live program time and seeks through segments', () => {
		const live = state({ segments, programDurationSeconds: 100 });
		const bar = buildBroadcastLiveProgramBar(live, {
			canSeek: true,
			nowMs: START.getTime() + 100_000 * 1000
		});
		assert.equal(broadcastProgramBarTime(bar, 15, { itemId: 'a' }), 15);
		assert.equal(broadcastProgramBarTime(bar, 25, { itemId: 'b' }), 50);
		assert.equal(broadcastProgramBarTime(bar, 55, { itemId: 'b' }), 70);
		const target = resolveBroadcastLiveProgramSeek(live, 50);
		assert.equal(target?.itemId, 'b');
		assert.equal(target?.programTimeSeconds, 50);
		assert.equal(target?.audioPositionSeconds, 25);
	});
});
