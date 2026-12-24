import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { BroadcastProgramBar, BroadcastProgramMoment } from '$lib/entities/broadcast';
import type { Track } from '$lib/entities/audio';
import {
	buildBookmarkMarkers,
	buildCombinedSeekMarkers,
	buildScheduledArtworks,
	findCurrentChapterMoment,
	isBroadcastPath,
	isClipPreviewHidden,
	isGlobalPlayerMomentLocked,
	momentDisplaySeconds,
	mostReplayedChapterKey,
	parseMostReplayedBuckets,
	pickActiveArtwork,
	pickActiveChapterMoments,
	playbackSourceOf,
	resolveProgramTime,
	resolveReachedMomentSeconds,
	resolveReplaySeekPosition,
	toBroadcastMoments,
	type GlobalPlayerMoment
} from './global-player-model';

function track(extra: Partial<Track> = {}): Track {
	return { url: '/audio/demo.mp3', ...extra };
}

function moment(id: string, extra: Partial<GlobalPlayerMoment> = {}): GlobalPlayerMoment {
	return {
		id,
		chapterId: 'ch-1',
		versionId: 'default',
		title: `Момент ${id}`,
		timestampSeconds: 10,
		...extra
	};
}

const LIVE_BAR: BroadcastProgramBar = {
	version: 1,
	mode: 'live',
	broadcastId: 'bc-1',
	programDurationSeconds: 120,
	canSeek: true,
	items: [
		{
			id: 'item-a',
			itemIndex: 0,
			title: 'Первая глава',
			bookTitle: 'Книга',
			volumeTitle: 'Том',
			programStartSeconds: 0,
			programEndSeconds: 60,
			durationSeconds: 60,
			audioStartSeconds: 0
		},
		{
			id: 'item-b',
			itemIndex: 1,
			title: 'Вторая глава',
			bookTitle: 'Книга',
			volumeTitle: 'Том',
			programStartSeconds: 60,
			programEndSeconds: 120,
			durationSeconds: 60,
			audioStartSeconds: 0
		}
	],
	segments: []
};

const REPLAY_BAR: BroadcastProgramBar = {
	...LIVE_BAR,
	mode: 'replay',
	items: [],
	segments: [
		{
			id: 'seg-1',
			itemId: 'item-a',
			itemIndex: 0,
			title: 'Первая глава',
			programStartSeconds: 10,
			programEndSeconds: 50,
			audioStartSeconds: 100,
			audioEndSeconds: 140,
			playbackRate: 1
		}
	]
};

const REPLAY_TRACK = track({
	broadcastId: 'bc-1',
	broadcastReplay: {
		segmentId: 'seg-1',
		programStartSeconds: 10,
		programEndSeconds: 50,
		audioStartSeconds: 100,
		audioEndSeconds: 140,
		programDurationSeconds: 120,
		playbackRate: 1
	}
});

describe('playbackSourceOf', () => {
	it('prefers live, then replay, otherwise regular', () => {
		assert.equal(playbackSourceOf(true, true), 'live');
		assert.equal(playbackSourceOf(false, true), 'replay');
		assert.equal(playbackSourceOf(false, false), 'regular');
	});
});

describe('parseMostReplayedBuckets', () => {
	it('accepts exactly 100 finite numbers', () => {
		const buckets = Array.from({ length: 100 }, (_, i) => i / 10);
		assert.deepEqual(parseMostReplayedBuckets({ buckets }), buckets);
	});

	it('rejects wrong lengths, non-numbers and missing payloads', () => {
		assert.equal(parseMostReplayedBuckets({ buckets: [1, 2] }), null);
		assert.equal(
			parseMostReplayedBuckets({ buckets: Array.from({ length: 100 }, () => '1') }),
			null
		);
		const nan = Array.from({ length: 100 }, () => 0);
		nan[3] = Number.NaN;
		assert.equal(parseMostReplayedBuckets({ buckets: nan }), null);
		assert.equal(parseMostReplayedBuckets(null), null);
		assert.equal(parseMostReplayedBuckets({}), null);
	});
});

describe('mostReplayedChapterKey', () => {
	it('joins chapter and normalized version', () => {
		assert.equal(mostReplayedChapterKey({ id: 'ch-1', versionId: 'anna' }), 'ch-1::anna');
		assert.equal(mostReplayedChapterKey({ id: 'ch-1' }), 'ch-1::default');
	});

	it('skips broadcasts and unusable ids', () => {
		assert.equal(mostReplayedChapterKey({ id: 'ch-1', broadcastId: 'bc-1' }), null);
		assert.equal(mostReplayedChapterKey({ id: 'ch-1', broadcastLive: true }), null);
		assert.equal(mostReplayedChapterKey({ id: 42 }), null);
		assert.equal(mostReplayedChapterKey({ id: '' }), null);
		assert.equal(mostReplayedChapterKey(null), null);
	});
});

describe('scheduled artwork', () => {
	it('filters malformed entries and sorts by show time', () => {
		const raw = [
			{ imageUrl: '/b.jpg', showAtSeconds: 20 },
			{ imageUrl: '/a.jpg', showAtSeconds: 5 },
			null,
			{ imageUrl: 42, showAtSeconds: 1 },
			{ imageUrl: '/c.jpg', showAtSeconds: Number.NaN }
		];
		assert.deepEqual(buildScheduledArtworks(raw), [
			{ imageUrl: '/a.jpg', showAtSeconds: 5 },
			{ imageUrl: '/b.jpg', showAtSeconds: 20 }
		]);
		assert.deepEqual(buildScheduledArtworks(undefined), []);
	});

	it('returns the latest started artwork or the fallback', () => {
		const scheduled = buildScheduledArtworks([
			{ imageUrl: '/a.jpg', showAtSeconds: 5 },
			{ imageUrl: '/b.jpg', showAtSeconds: 20 }
		]);
		assert.equal(pickActiveArtwork([], 100, '/fallback.jpg'), '/fallback.jpg');
		assert.equal(pickActiveArtwork(scheduled, 0, '/fallback.jpg'), '/fallback.jpg');
		assert.equal(pickActiveArtwork(scheduled, 5, '/fallback.jpg'), '/a.jpg');
		assert.equal(pickActiveArtwork(scheduled, 25, '/fallback.jpg'), '/b.jpg');
	});
});

describe('toBroadcastMoments', () => {
	it('maps program moments to the shared shape and sorts by program time', () => {
		const source: BroadcastProgramMoment[] = [
			{
				id: 'm2',
				key: 'k2',
				itemId: 'item-b',
				itemIndex: 1,
				itemTitle: 'Вторая',
				volumeTitle: 'Том',
				bookTitle: 'Книга',
				chapterId: 'ch-2',
				versionId: 'default',
				title: 'Вторая точка',
				showAtSeconds: 30,
				programStartSeconds: 60,
				programTimeSeconds: 90,
				illustrationId: null,
				imageUrl: null,
				blurhash: null,
				caption: null,
				sortOrder: 2
			},
			{
				id: 'm1',
				key: 'k1',
				itemId: 'item-a',
				itemIndex: 0,
				itemTitle: 'Первая',
				volumeTitle: 'Том',
				chapterId: 'ch-1',
				versionId: 'default',
				title: 'Первая точка',
				showAtSeconds: 10,
				programStartSeconds: 0,
				programTimeSeconds: 10,
				illustrationId: 'ill-1',
				imageUrl: '/i.jpg',
				blurhash: null,
				caption: 'подпись',
				sortOrder: 1
			}
		];
		const mapped = toBroadcastMoments(source);
		assert.deepEqual(
			mapped.map((m) => m.id),
			['m1', 'm2']
		);
		assert.equal(mapped[0].timestampSeconds, 10);
		assert.equal(mapped[0].programTimeSeconds, 10);
		assert.equal(mapped[0].illustrationId, 'ill-1');
		assert.equal(mapped[0].imageUrl, '/i.jpg');
		assert.equal(mapped[0].itemTitle, 'Первая');
		assert.equal(mapped[0].bookTitle, undefined);
	});

	it('breaks program-time ties by id', () => {
		const base = {
			itemId: 'item-a',
			itemIndex: 0,
			itemTitle: 'Первая',
			volumeTitle: 'Том',
			chapterId: 'ch-1',
			versionId: 'default',
			title: 'Точка',
			showAtSeconds: 1,
			programStartSeconds: 0,
			programTimeSeconds: 10,
			illustrationId: null,
			imageUrl: null,
			blurhash: null,
			caption: null,
			sortOrder: 0
		};
		const mapped = toBroadcastMoments([
			{ ...base, id: 'b', key: 'b' },
			{ ...base, id: 'a', key: 'a' }
		]);
		assert.deepEqual(
			mapped.map((m) => m.id),
			['a', 'b']
		);
	});
});

describe('pickActiveChapterMoments', () => {
	const input = {
		isBroadcast: false,
		broadcastMoments: [] as GlobalPlayerMoment[],
		chapterId: 'ch-1',
		versionId: 'default',
		currentMomentsKey: 'ch-1|default',
		fetchedMoments: [] as GlobalPlayerMoment[],
		fetchedMomentsKey: '',
		localMoments: [] as GlobalPlayerMoment[]
	};

	it('uses broadcast program moments during a broadcast', () => {
		const broadcast = [moment('b1', { chapterId: 'other' })];
		assert.equal(
			pickActiveChapterMoments({ ...input, isBroadcast: true, broadcastMoments: broadcast }),
			broadcast
		);
	});

	it('returns the fresh fetched moments only for the matching key and chapter', () => {
		const fetched = [moment('a', { chapterId: 'ch-1' }), moment('b', { chapterId: 'ch-2' })];
		const picked = pickActiveChapterMoments({
			...input,
			fetchedMoments: fetched,
			fetchedMomentsKey: 'ch-1|default',
			localMoments: [moment('local')]
		});
		assert.deepEqual(
			picked.map((m) => m.id),
			['a']
		);
		const stale = pickActiveChapterMoments({
			...input,
			fetchedMoments: fetched,
			fetchedMomentsKey: 'old',
			localMoments: [moment('local')]
		});
		assert.deepEqual(
			stale.map((m) => m.id),
			['local']
		);
	});

	it('falls back to sorted local moments of the current version, then default', () => {
		const local = [
			moment('late', { timestampSeconds: 30, versionId: 'anna' }),
			moment('early', { timestampSeconds: 10, versionId: 'anna' }),
			moment('def', { timestampSeconds: 5, versionId: 'default' })
		];
		const named = pickActiveChapterMoments({ ...input, versionId: 'anna', localMoments: local });
		assert.deepEqual(
			named.map((m) => m.id),
			['early', 'late']
		);
		const fallback = pickActiveChapterMoments({
			...input,
			versionId: 'boris',
			localMoments: local
		});
		assert.deepEqual(
			fallback.map((m) => m.id),
			['def']
		);
		const onlyDefault = pickActiveChapterMoments({
			...input,
			localMoments: [moment('def', { versionId: 'default' })]
		});
		assert.deepEqual(
			onlyDefault.map((m) => m.id),
			['def']
		);
	});

	it('returns no moments without a chapter id', () => {
		assert.deepEqual(
			pickActiveChapterMoments({ ...input, chapterId: '', localMoments: [moment('a')] }),
			[]
		);
	});
});

describe('findCurrentChapterMoment', () => {
	const moments = [moment('a', { timestampSeconds: 10 }), moment('b', { timestampSeconds: 30 })];

	it('finds the last moment not after the given time', () => {
		assert.equal(findCurrentChapterMoment(moments, 5, false), null);
		assert.equal(findCurrentChapterMoment(moments, 10, false)?.id, 'a');
		assert.equal(findCurrentChapterMoment(moments, 29, false)?.id, 'a');
		assert.equal(findCurrentChapterMoment(moments, 30, false)?.id, 'b');
		assert.equal(findCurrentChapterMoment(moments, 99, false)?.id, 'b');
	});

	it('uses program time for broadcast moments', () => {
		const broadcast = [
			moment('m1', { timestampSeconds: 90, programTimeSeconds: 10 }),
			moment('m2', { timestampSeconds: 95, programTimeSeconds: 30 })
		];
		assert.equal(findCurrentChapterMoment(broadcast, 15, true)?.id, 'm1');
		assert.equal(findCurrentChapterMoment(broadcast, 31, true)?.id, 'm2');
	});
});

describe('moment display and spoiler lock', () => {
	it('uses program time in broadcasts when it exists', () => {
		assert.equal(momentDisplaySeconds(moment('a', { programTimeSeconds: 70 }), true), 70);
		assert.equal(momentDisplaySeconds(moment('a', { timestampSeconds: 15 }), true), 15);
		assert.equal(
			momentDisplaySeconds(moment('a', { timestampSeconds: 15, programTimeSeconds: 70 }), false),
			15
		);
	});

	it('locks future moments and honours reveal/completion flags', () => {
		const future = moment('a', { timestampSeconds: 30 });
		const context = {
			isBroadcast: false,
			reachedSeconds: 10,
			showAllSpoilers: false,
			isChapterCompleted: false
		};
		assert.equal(isGlobalPlayerMomentLocked(future, context), true);
		assert.equal(isGlobalPlayerMomentLocked(future, { ...context, reachedSeconds: 30 }), false);
		assert.equal(isGlobalPlayerMomentLocked(future, { ...context, showAllSpoilers: true }), false);
		assert.equal(
			isGlobalPlayerMomentLocked(future, { ...context, isChapterCompleted: true }),
			false
		);
		assert.equal(
			isGlobalPlayerMomentLocked(moment('b', { timestampSeconds: 30, programTimeSeconds: 5 }), {
				...context,
				isBroadcast: true
			}),
			false
		);
	});

	it('resolves the reached point per playback mode', () => {
		assert.equal(
			resolveReachedMomentSeconds({
				isBroadcast: true,
				programTime: 42,
				hasReplayMeta: true,
				currentTime: 5,
				progressSeconds: 99
			}),
			42
		);
		assert.equal(
			resolveReachedMomentSeconds({
				isBroadcast: false,
				programTime: 0,
				hasReplayMeta: true,
				currentTime: 5,
				progressSeconds: 99
			}),
			5
		);
		assert.equal(
			resolveReachedMomentSeconds({
				isBroadcast: false,
				programTime: 0,
				hasReplayMeta: false,
				currentTime: 5,
				progressSeconds: 99
			}),
			99
		);
		assert.equal(
			resolveReachedMomentSeconds({
				isBroadcast: false,
				programTime: 0,
				hasReplayMeta: false,
				currentTime: 5
			}),
			5
		);
	});
});

describe('resolveProgramTime', () => {
	it('returns 0 without a bar or track', () => {
		assert.equal(
			resolveProgramTime({ bar: null, track: track(), currentTime: 1, replayGap: null }),
			0
		);
		assert.equal(
			resolveProgramTime({ bar: LIVE_BAR, track: null, currentTime: 1, replayGap: null }),
			0
		);
	});

	it('maps live audio time through the active playlist item', () => {
		assert.equal(
			resolveProgramTime({
				bar: LIVE_BAR,
				track: track({ broadcastItemId: 'item-b' }),
				currentTime: 10,
				replayGap: null
			}),
			70
		);
	});

	it('prefers the replay gap anchor while it matches the bar', () => {
		assert.equal(
			resolveProgramTime({
				bar: REPLAY_BAR,
				track: REPLAY_TRACK,
				currentTime: 10,
				replayGap: { broadcastId: 'bc-1', programEndSeconds: 100, remainingSeconds: 40 }
			}),
			60
		);
		assert.equal(
			resolveProgramTime({
				bar: REPLAY_BAR,
				track: REPLAY_TRACK,
				currentTime: 10,
				replayGap: { broadcastId: 'bc-other', programEndSeconds: 100, remainingSeconds: 40 }
			}),
			10
		);
	});

	it('clamps the replay gap result to the bar duration', () => {
		assert.equal(
			resolveProgramTime({
				bar: REPLAY_BAR,
				track: REPLAY_TRACK,
				currentTime: 0,
				replayGap: { broadcastId: 'bc-1', programEndSeconds: 300, remainingSeconds: 0 }
			}),
			120
		);
	});
});

describe('resolveReplaySeekPosition', () => {
	it('maps program seconds into the replay segment audio range', () => {
		assert.equal(resolveReplaySeekPosition(REPLAY_BAR, REPLAY_TRACK, 20), 110);
		assert.equal(resolveReplaySeekPosition(REPLAY_BAR, REPLAY_TRACK, -5), 100);
		assert.equal(resolveReplaySeekPosition(REPLAY_BAR, REPLAY_TRACK, 500), 140);
	});

	it('falls back to local program seconds without replay meta and skips unknown segments', () => {
		assert.equal(resolveReplaySeekPosition(REPLAY_BAR, track(), 20), 20);
		const missing = {
			...REPLAY_TRACK,
			broadcastReplay: { ...(REPLAY_TRACK.broadcastReplay as object), segmentId: 'missing' }
		};
		assert.equal(resolveReplaySeekPosition(REPLAY_BAR, missing as Track, 20), null);
	});
});

describe('buildBookmarkMarkers', () => {
	const local = [
		{ id: 'one', timestampSeconds: 20, endTimestampSeconds: 40, note: 'Заметка' },
		{ id: 'default-version', timestampSeconds: 60, versionId: 'default' },
		{ id: 'other-version', timestampSeconds: 80, versionId: 'other' }
	];

	it('is empty without duration or when listener bookmarks are hidden', () => {
		assert.deepEqual(
			buildBookmarkMarkers({
				duration: 0,
				track: track(),
				isBroadcast: false,
				isBroadcastHost: false,
				localBookmarks: local
			}),
			[]
		);
		assert.deepEqual(
			buildBookmarkMarkers({
				duration: 100,
				track: track({ broadcastBookmarksVisible: false }),
				isBroadcast: false,
				isBroadcastHost: false,
				localBookmarks: local
			}),
			[]
		);
	});

	it('maps regular local bookmarks of the current version with clamped percents', () => {
		const markers = buildBookmarkMarkers({
			duration: 100,
			track: track({ id: 'ch-1' }),
			isBroadcast: false,
			isBroadcastHost: false,
			localBookmarks: local
		});
		assert.deepEqual(markers, [
			{ id: 'one', percent: 20, endPercent: 40, note: 'Заметка' },
			{ id: 'default-version', percent: 60, endPercent: undefined, note: '1:00' }
		]);
	});

	it('uses listener-visible broadcast bookmarks, filtered by item scope', () => {
		const broadcast = track({
			id: 'ch-1',
			versionId: 'default',
			broadcastId: 'bc-1',
			broadcastItemId: 'item-a',
			broadcastBookmarks: [
				{ id: 'visible', timestampSeconds: 10, broadcastItemId: 'item-a' },
				{ id: 'other-item', timestampSeconds: 20, broadcastItemId: 'item-b' },
				{ id: 'chapter-only', timestampSeconds: 30, chapterId: 'ch-1' },
				{ id: 'bad' },
				{ id: 'legacy', timestampSeconds: 40, chapterId: 'ch-2' }
			]
		});
		const markers = buildBookmarkMarkers({
			duration: 100,
			track: broadcast,
			isBroadcast: true,
			isBroadcastHost: false,
			localBookmarks: local
		});
		assert.deepEqual(
			markers.map((m) => m.id),
			['visible', 'chapter-only']
		);
	});

	it('hosts see their local scoped bookmarks instead of listener markers', () => {
		const broadcast = track({
			id: 'ch-1',
			broadcastId: 'bc-1',
			broadcastItemId: 'item-a',
			broadcastBookmarks: [{ id: 'visible', timestampSeconds: 10, broadcastItemId: 'item-a' }]
		});
		const markers = buildBookmarkMarkers({
			duration: 100,
			track: broadcast,
			isBroadcast: true,
			isBroadcastHost: true,
			localBookmarks: [
				{ id: 'host', timestampSeconds: 20, versionId: 'default', chapterId: 'ch-1' },
				{ id: 'other-version', timestampSeconds: 30, versionId: 'other', chapterId: 'ch-1' }
			]
		});
		assert.deepEqual(
			markers.map((m) => m.id),
			['host']
		);
	});
});

describe('buildCombinedSeekMarkers', () => {
	const bookmarks = [{ id: 'b1', percent: 10, note: 'Закладка' }];

	it('returns bookmarks only when there are no moments or no duration', () => {
		const expected = [{ id: 'b1', percent: 10, note: 'Закладка', kind: 'bookmark' }];
		assert.deepEqual(
			buildCombinedSeekMarkers({
				duration: 0,
				bookmarkMarkers: bookmarks,
				moments: [moment('m')],
				isMomentLocked: () => false
			}),
			expected
		);
		assert.deepEqual(
			buildCombinedSeekMarkers({
				duration: 100,
				bookmarkMarkers: bookmarks,
				moments: [],
				isMomentLocked: () => false
			}),
			expected
		);
	});

	it('adds in-range moments with kind and spoiler notes', () => {
		const markers = buildCombinedSeekMarkers({
			duration: 100,
			bookmarkMarkers: bookmarks,
			moments: [
				moment('m1', { timestampSeconds: 25, title: 'Поворот' }),
				moment('m2', { timestampSeconds: 50, title: 'Тайна', illustrationId: 'ill-1' }),
				moment('outside', { timestampSeconds: 120 })
			],
			isMomentLocked: (m) => m.id === 'm2'
		});
		assert.deepEqual(markers, [
			{ id: 'b1', percent: 10, note: 'Закладка', kind: 'bookmark' },
			{ id: 'moment-m1', percent: 25, kind: 'moment', note: 'Поворот (0:25)' },
			{ id: 'moment-m2', percent: 50, kind: 'illustration', note: 'Спойлер · 0:50' }
		]);
	});
});

describe('route helpers', () => {
	it('recognizes the broadcasts section', () => {
		assert.equal(isBroadcastPath('/broadcasts'), true);
		assert.equal(isBroadcastPath('/broadcasts/abc'), true);
		assert.equal(isBroadcastPath('/broadcasts-other'), false);
		assert.equal(isBroadcastPath('/'), false);
	});

	it('hides the global bar only for a clip preview on its bookmark page', () => {
		assert.equal(isClipPreviewHidden(true, '/bookmarks/abc'), true);
		assert.equal(isClipPreviewHidden(true, '/bookmarks/abc/'), true);
		assert.equal(isClipPreviewHidden(true, '/bookmarks'), false);
		assert.equal(isClipPreviewHidden(true, '/bookmarks/abc/edit'), false);
		assert.equal(isClipPreviewHidden(false, '/bookmarks/abc'), false);
		assert.equal(isClipPreviewHidden(undefined, '/bookmarks/abc'), false);
	});
});
