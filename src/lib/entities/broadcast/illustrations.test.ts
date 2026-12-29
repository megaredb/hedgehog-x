import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	broadcastIllustrationProgramTimeForLocal,
	buildBroadcastIllustration,
	filterBroadcastIllustrationsForItem,
	isBroadcastIllustrationForItem,
	isBroadcastIllustrationForCurrentItem,
	isBroadcastIllustrationRevealed,
	resolveBroadcastIllustrationLocalTime,
	resolveBroadcastItemLocalTimeAtProgram,
	type BroadcastIllustration,
	type BroadcastIllustrationTimingContext
} from '$lib/entities/broadcast/illustrations';
import { buildBroadcastReplayTimeline } from '$lib/entities/broadcast/replay';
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
		createdAt: START,
		...overrides
	};
}

const playlist = [
	item({ id: 'a', position: 0, durationSeconds: 100 }),
	item({ id: 'b', position: 1, durationSeconds: 100 }),
	item({ id: 'c', position: 2, durationSeconds: 100 })
];

function state(overrides: Partial<BroadcastState> = {}): BroadcastState {
	return {
		id: 'b1',
		items: playlist,
		currentItemId: 'a',
		programDurationSeconds: 300,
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

const fastTimeline = buildBroadcastReplayTimeline(
	state({
		segments: [segment('s1', 'a', 0, 30, 0, 30, 1), segment('s2', 'b', 40, 60, 10, 40, 1.5)]
	})
);

function image(
	id: string,
	itemId: string | null,
	showAtSeconds: number,
	versionId = 'default',
	chapterId = itemId ? 'chapter-' + itemId : 'chapter-a'
) {
	return {
		id,
		key: `${itemId ?? 'legacy'}:${versionId}:${id}:0`,
		itemId,
		itemIndex: itemId ? playlist.findIndex((entry) => entry.id === itemId) : null,
		chapterId,
		versionId,
		imageUrl: '/img/' + id + '.webp',
		caption: null,
		showAtSeconds,
		programStartSeconds: 0,
		programTimeSeconds: showAtSeconds,
		sortOrder: 0
	} satisfies BroadcastIllustration;
}

function liveContext(
	currentItemId: string | null,
	localTimeSeconds: number,
	overrides: Partial<BroadcastIllustrationTimingContext> = {}
): BroadcastIllustrationTimingContext {
	const current = playlist.find((entry) => entry.id === currentItemId) ?? null;
	return {
		kind: 'live',
		currentItemId,
		currentChapterId: current?.chapterId ?? 'chapter-a',
		currentVersionId: current?.versionId ?? 'default',
		localTimeSeconds,
		programTimeSeconds: localTimeSeconds,
		items: playlist,
		replayTimeline: null,
		...overrides
	};
}

function replayContext(programTimeSeconds: number): BroadcastIllustrationTimingContext {
	return {
		kind: 'published',
		currentItemId: 'b',
		currentChapterId: 'chapter-b',
		currentVersionId: 'default',
		localTimeSeconds: 0,
		programTimeSeconds,
		items: playlist,
		replayTimeline: fastTimeline
	};
}

describe('broadcast illustration binding', () => {
	it('builds local offset plus a separate derived program time', () => {
		const built = buildBroadcastIllustration(playlist[1], 1, 100, {
			id: 'm1',
			imageUrl: '/m1.webp',
			caption: 'Moment',
			showAtSeconds: 12.5,
			sortOrder: 3
		});
		assert.equal(built.itemId, 'b');
		assert.equal(built.versionId, 'default');
		assert.equal(built.chapterId, 'chapter-b');
		assert.equal(built.showAtSeconds, 12.5);
		assert.equal(built.programStartSeconds, 100);
		assert.equal(built.programTimeSeconds, 112.5);
		assert.equal(built.key, 'b:default:m1:0');
	});

	it('keeps unique keys for the same moment id in different items', () => {
		const moment = {
			id: 'same',
			imageUrl: '/same.webp',
			caption: null,
			showAtSeconds: 5,
			sortOrder: 0
		};
		const first = buildBroadcastIllustration(playlist[0], 0, 0, moment, { ordinal: 0 });
		const second = buildBroadcastIllustration(playlist[1], 1, 100, moment, { ordinal: 0 });
		assert.notEqual(first.key, second.key);
		assert.equal(new Set([first.key, second.key]).size, 2);
		// Same key continues to carry the moment id used by existing message tags / active id.
		assert.equal(first.id, 'same');
		assert.equal(second.id, 'same');
	});

	it('matches current item/version and falls back only for legacy rows without itemId', () => {
		const current = image('m1', 'b', 5);
		const other = image('m1', 'c', 5);
		const legacy = image('m1', null, 5, 'default', 'chapter-b');
		const wrongVersion = image('m1', null, 5, 'other', 'chapter-b');
		const scope = { itemId: 'b', chapterId: 'chapter-b', versionId: 'default' };
		assert.equal(isBroadcastIllustrationForItem(current, scope), true);
		assert.equal(isBroadcastIllustrationForItem(other, scope), false);
		assert.equal(isBroadcastIllustrationForItem(legacy, scope), true);
		assert.equal(isBroadcastIllustrationForItem(wrongVersion, scope), false);
		assert.equal(isBroadcastIllustrationForItem(other, { ...scope, itemId: null }), false);
		assert.deepEqual(
			filterBroadcastIllustrationsForItem([current, other, legacy], scope).map((entry) => entry.id),
			['m1', 'm1']
		);
		assert.equal(isBroadcastIllustrationForCurrentItem(current, liveContext('b', 0)), true);
	});
});

describe('replay local time mapping', () => {
	it('maps program time to item-local audio time with rate and gaps', () => {
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'a', 0), 0);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'a', 10), 10);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'a', 30), 30);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'a', 35), 30);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'b', 39), null);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'b', 40), 10);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'b', 45), 17.5);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'b', 50), 25);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'b', 60), 40);
		assert.equal(resolveBroadcastItemLocalTimeAtProgram(fastTimeline, 'c', 45), null);
	});

	it('derives program time from a local offset for display/navigation', () => {
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'a', 10), 10);
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'b', 10), 40);
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'b', 17.5), 45);
		assert.ok(
			Math.abs(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'b', 30)! - (40 + 20 / 1.5)) <
				0.0001
		);
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'b', 40), 60);
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'b', 0), 40);
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'b', 41), null);
		assert.equal(broadcastIllustrationProgramTimeForLocal(fastTimeline, 'c', 1), null);
	});

	it('compares spoilers with local audio time, not the program time', () => {
		const moment = image('m1', 'b', 17.5);
		assert.equal(isBroadcastIllustrationRevealed(moment, replayContext(44)), false);
		assert.equal(isBroadcastIllustrationRevealed(moment, replayContext(45)), true);
		assert.equal(isBroadcastIllustrationRevealed(image('m1', 'b', 18), replayContext(45)), false);
		// Before item b starts its local time is unknown -> hidden even for showAt 0.
		assert.equal(isBroadcastIllustrationRevealed(image('m1', 'b', 0), replayContext(39)), false);
		// After item b has played, all its local offsets are reached.
		assert.equal(isBroadcastIllustrationRevealed(image('m1', 'b', 40), replayContext(60)), true);
		// An item with no played segment is never revealed.
		assert.equal(isBroadcastIllustrationRevealed(image('m1', 'c', 0), replayContext(60)), false);
	});

	it('stays hidden in the gap before an item and revealed in the gap after it', () => {
		const afterA = replayContext(35);
		assert.equal(isBroadcastIllustrationRevealed(image('a', 'a', 30), afterA), true);
		assert.equal(isBroadcastIllustrationRevealed(image('b', 'b', 10), afterA), false);
		const afterB = replayContext(65);
		assert.equal(isBroadcastIllustrationRevealed(image('b', 'b', 40), afterB), true);
	});
});

describe('live local time spoilers', () => {
	it('uses current item local time and hides later items', () => {
		const ctx = liveContext('b', 25);
		assert.equal(isBroadcastIllustrationRevealed(image('a', 'a', 50), ctx), true);
		assert.equal(isBroadcastIllustrationRevealed(image('b', 'b', 20), ctx), true);
		assert.equal(isBroadcastIllustrationRevealed(image('b', 'b', 26), ctx), false);
		assert.equal(isBroadcastIllustrationRevealed(image('c', 'c', 0), ctx), false);
		assert.equal(resolveBroadcastIllustrationLocalTime(image('b', 'b', 20), ctx), 25);
	});

	it('fallback matches chapter + version for legacy images without itemId', () => {
		const ctx = liveContext('b', 25);
		assert.equal(
			isBroadcastIllustrationRevealed(image('m1', null, 20, 'default', 'chapter-b'), ctx),
			true
		);
		assert.equal(
			isBroadcastIllustrationRevealed(image('m1', null, 26, 'default', 'chapter-b'), ctx),
			false
		);
		assert.equal(
			isBroadcastIllustrationRevealed(image('m1', null, 20, 'another', 'chapter-b'), ctx),
			false
		);
		assert.equal(
			isBroadcastIllustrationRevealed(image('m1', 'a', 20), {
				...ctx,
				localTimeSeconds: 0
			}),
			true
		);
	});

	it('always reveals the cover illustration', () => {
		const cover: BroadcastIllustration = {
			...image('cover', null, 0),
			key: 'cover',
			isCover: true,
			chapterId: null,
			versionId: null
		};
		assert.equal(isBroadcastIllustrationRevealed(cover, liveContext('a', 0)), true);
		assert.equal(isBroadcastIllustrationRevealed(cover, replayContext(0)), true);
	});
});
