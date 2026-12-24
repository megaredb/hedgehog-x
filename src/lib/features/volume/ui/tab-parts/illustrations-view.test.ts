import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	OfflineChapter,
	OfflineIllustration,
	OfflineProgress
} from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import { formatDuration } from '$lib/shared/lib/utils';
import {
	buildIllustrationGroups,
	groupIllustrations,
	illustrationLockLabel,
	illustrationSpoilerImageClass,
	illustrationSpoilerTextClass,
	isIllustrationSpoilerLocked,
	linkedIllustrationMoments,
	mergeChapterProgress,
	selectVersionTimings,
	type IllustrationTiming,
	type ServerChapterProgress
} from './illustrations-view';

function makeChapter(overrides: Partial<OfflineChapter> = {}): OfflineChapter {
	return {
		id: 'ch-1',
		volumeId: 'vol-1',
		chapterNumber: 1,
		title: 'Глава 1. Первый снег',
		audioUrl: '/audio/ch-1.mp3',
		durationSeconds: 1200,
		likesCount: 0,
		...overrides
	};
}

function makeIllustration(overrides: Partial<OfflineIllustration> = {}): OfflineIllustration {
	return {
		id: 'ill-1',
		volumeId: 'vol-1',
		imageUrl: '/img/ill-1.webp',
		caption: 'Иллюстрация',
		sortOrder: 0,
		...overrides
	};
}

function makeTiming(overrides: Partial<IllustrationTiming> = {}): IllustrationTiming {
	return {
		chapterId: 'ch-1',
		illustrationId: 'ill-1',
		showAtSeconds: 30,
		...overrides
	};
}

function makeLocal(overrides: Partial<OfflineProgress> = {}): OfflineProgress {
	return {
		chapterId: 'ch-1',
		progressSeconds: 0,
		isCompleted: false,
		updatedAt: 1,
		...overrides
	};
}

function makeServer(overrides: Partial<ServerChapterProgress> = {}): ServerChapterProgress {
	return {
		chapterId: 'ch-1',
		versionId: 'default',
		progressSeconds: 0,
		isCompleted: false,
		...overrides
	};
}

describe('selectVersionTimings', () => {
	const timings: IllustrationTiming[] = [
		makeTiming({ chapterId: 'ch-1', showAtSeconds: 10 }),
		makeTiming({ chapterId: 'ch-1', versionId: 'v2', showAtSeconds: 20 }),
		makeTiming({ chapterId: 'ch-2', illustrationId: 'ill-2', showAtSeconds: 5 }),
		makeTiming({ chapterId: 'ch-3', versionId: 'v2', illustrationId: 'ill-3', showAtSeconds: 8 })
	];

	it('keeps the default timings for the default version', () => {
		assert.deepEqual(selectVersionTimings(timings, 'default'), [timings[0], timings[2]]);
		assert.deepEqual(selectVersionTimings(timings, ''), [timings[0], timings[2]]);
	});

	it('prefers the custom timing only for chapters that have one', () => {
		assert.deepEqual(selectVersionTimings(timings, 'v2'), [timings[1], timings[2], timings[3]]);
		assert.deepEqual(selectVersionTimings(timings, 'v3'), [timings[0], timings[2]]);
	});
});

describe('mergeChapterProgress', () => {
	it('merges server and local progress by base chapter id', () => {
		const map = mergeChapterProgress(
			[
				makeServer({ chapterId: 'ch-1', progressSeconds: 100 }),
				makeServer({ chapterId: 'ch-4', progressSeconds: 0, isCompleted: true })
			],
			[
				makeLocal({ chapterId: 'ch-1', progressSeconds: 150 }),
				makeLocal({ chapterId: 'ch-1::v2', progressSeconds: 40 }),
				makeLocal({ chapterId: 'ch-3::v2', baseChapterId: 'ch-3', progressSeconds: 60 })
			],
			null
		);
		assert.deepEqual(map.get('ch-1'), { progressSeconds: 150, isCompleted: false });
		assert.deepEqual(map.get('ch-4'), { progressSeconds: 0, isCompleted: true });
		assert.deepEqual(map.get('ch-3'), { progressSeconds: 60, isCompleted: false });
	});

	it('ignores empty and broadcast progress entries', () => {
		const map = mergeChapterProgress(
			[makeServer({ chapterId: 'ch-empty' })],
			[
				makeLocal({ chapterId: 'ch-skip' }),
				makeLocal({ chapterId: 'broadcast-progress:bc-1', progressSeconds: 30 }),
				makeLocal({ chapterId: 'ch-broadcast', broadcastId: 'bc-1', progressSeconds: 30 }),
				makeLocal({ chapterId: 'ch-done', isCompleted: true })
			],
			null
		);
		assert.equal(map.has('ch-empty'), false);
		assert.equal(map.has('ch-skip'), false);
		assert.equal(map.has('broadcast-progress:bc-1'), false);
		assert.equal(map.has('ch-broadcast'), false);
		assert.deepEqual(map.get('ch-done'), { progressSeconds: 0, isCompleted: true });
	});

	it('adds the current chapter without marking it completed', () => {
		const map = mergeChapterProgress(
			[makeServer({ chapterId: 'ch-1', progressSeconds: 100, isCompleted: true })],
			[],
			{ chapterId: 'ch-1', progressSeconds: 120, isPlaying: true }
		);
		assert.deepEqual(map.get('ch-1'), { progressSeconds: 120, isCompleted: true });
		const silent = mergeChapterProgress([], [], {
			chapterId: 'ch-2',
			progressSeconds: 0,
			isPlaying: false
		});
		assert.equal(silent.has('ch-2'), false);
	});
});

describe('groupIllustrations', () => {
	const chapters = [
		makeChapter({ id: 'ch-2', chapterNumber: 2, title: 'Второй вечер' }),
		makeChapter({ id: 'ch-1', chapterNumber: 1, title: 'Глава 1. Первый снег' })
	];
	const illustrations = [
		makeIllustration({ id: 'ill-volume', caption: 'Арт тома' }),
		makeIllustration({ id: 'ill-1' }),
		makeIllustration({ id: 'ill-2' }),
		makeIllustration({ id: 'ill-3' })
	];
	const timings: IllustrationTiming[] = [
		makeTiming({ illustrationId: 'ill-1', chapterId: 'ch-1' }),
		makeTiming({ illustrationId: 'ill-2', chapterId: 'ch-2' }),
		makeTiming({ illustrationId: 'ill-3', chapterId: 'ch-2' })
	];

	it('orders chapter groups by number and keeps volume-level art last', () => {
		const groups = groupIllustrations(illustrations, chapters, timings);
		assert.deepEqual(
			groups.map((group) => group.key),
			['ch-1', 'ch-2', 'volume']
		);
		assert.equal(groups[0].title, 'Глава 1. Первый снег');
		assert.equal(groups[1].title, strings.volume.illustrationsChapterHeading(2, 'Второй вечер'));
		assert.equal(groups[2].title, strings.volume.illustrationsVolumeHeading);
		assert.deepEqual(
			groups.map((group) => group.items.map((item) => item.id)),
			[['ill-1'], ['ill-2', 'ill-3'], ['ill-volume']]
		);
	});

	it('assigns a multi-chapter illustration to the first matching chapter', () => {
		const shared = [
			makeTiming({ illustrationId: 'ill-shared', chapterId: 'ch-1' }),
			makeTiming({ illustrationId: 'ill-shared', chapterId: 'ch-2' })
		];
		const groups = groupIllustrations([makeIllustration({ id: 'ill-shared' })], chapters, shared);
		assert.deepEqual(
			groups.map((group) => group.key),
			['ch-2']
		);
	});
});

describe('illustration spoilers', () => {
	const timings = [makeTiming({ showAtSeconds: 30 })];
	const progress = new Map([['ch-1', { progressSeconds: 30, isCompleted: false }]]);

	it('locks an illustration until the chapter reaches its timing', () => {
		assert.equal(
			isIllustrationSpoilerLocked('ill-1', {
				timings,
				progressByChapterId: new Map(),
				showAll: false,
				revealedIds: new Set()
			}),
			true
		);
		assert.equal(
			isIllustrationSpoilerLocked('ill-1', {
				timings,
				progressByChapterId: progress,
				showAll: false,
				revealedIds: new Set()
			}),
			false
		);
		assert.equal(
			isIllustrationSpoilerLocked('ill-1', {
				timings,
				progressByChapterId: new Map(),
				showAll: true,
				revealedIds: new Set()
			}),
			false
		);
		assert.equal(
			isIllustrationSpoilerLocked('ill-1', {
				timings,
				progressByChapterId: new Map(),
				showAll: false,
				revealedIds: new Set(['ill-1'])
			}),
			false
		);
		assert.equal(
			isIllustrationSpoilerLocked('ill-volume', {
				timings,
				progressByChapterId: new Map(),
				showAll: false,
				revealedIds: new Set()
			}),
			false
		);
	});

	it('describes the earliest unlock time or the chapter fallback', () => {
		assert.equal(
			illustrationLockLabel('ill-1', timings),
			strings.volume.spoilerWithTime(formatDuration(30))
		);
		assert.equal(
			illustrationLockLabel('ill-1', [makeTiming({ showAtSeconds: 0 })]),
			strings.volume.spoilerChapter
		);
		assert.equal(illustrationLockLabel('ill-volume', timings), strings.volume.spoilerChapter);
		assert.equal(
			illustrationLockLabel('ill-1', [
				makeTiming({ showAtSeconds: 90 }),
				makeTiming({ chapterId: 'ch-2', showAtSeconds: 20 })
			]),
			strings.volume.spoilerWithTime(formatDuration(20))
		);
	});

	it('keeps only titled timings for the linked moments list', () => {
		const momentTimings = [
			makeTiming({ title: 'Первый момент' }),
			makeTiming({ title: '   ' }),
			makeTiming({ title: undefined }),
			makeTiming({ illustrationId: 'ill-2', title: 'Чужой момент' })
		];
		assert.deepEqual(linkedIllustrationMoments('ill-1', momentTimings), [momentTimings[0]]);
	});

	it('builds group views with locked state, labels and moments', () => {
		const views = buildIllustrationGroups({
			illustrations: [makeIllustration(), makeIllustration({ id: 'ill-2' })],
			chapters: [makeChapter()],
			timings: [
				makeTiming({ title: 'Момент' }),
				makeTiming({ illustrationId: 'ill-2', showAtSeconds: 10 })
			],
			progressByChapterId: new Map(),
			showAll: false,
			revealedIds: new Set(['ill-2'])
		});
		assert.equal(views.length, 1);
		assert.equal(views[0].items.length, 2);
		assert.equal(views[0].items[0].locked, true);
		assert.equal(views[0].items[0].lockLabel, strings.volume.spoilerWithTime(formatDuration(30)));
		assert.deepEqual(views[0].items[0].moments, [makeTiming({ title: 'Момент' })]);
		assert.equal(views[0].items[1].locked, false);
	});

	it('maps spoiler classes without duplicating them in markup', () => {
		assert.equal(illustrationSpoilerTextClass(true), 'blur-[5px] select-none');
		assert.equal(illustrationSpoilerTextClass(false), '');
		assert.equal(illustrationSpoilerImageClass(true), 'scale-105 blur-xl');
		assert.equal(illustrationSpoilerImageClass(false), '');
	});
});
