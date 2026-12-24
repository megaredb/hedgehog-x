import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	activeChapterTrack,
	chapterVersionTracks,
	clampStudioSeek,
	effectiveStudioDuration,
	filterChapterMoments,
	illustrationOptionLabel,
	momentDeleteDescription,
	momentSaveFailureMessage,
	momentTimecode,
	resolveStudioChapterSelection,
	resolveStudioVersionSelection,
	studioAudioSrc,
	studioChapterDuration,
	studioProgressPercent,
	studioSeekFromPointer,
	studioTimecodeMax,
	studioVersionLabel,
	timelineMarkerPercent,
	type StudioVolumeTrack
} from './chapter-timeline';
import type {
	AdminAudioVersion,
	AdminChapterMoment,
	AdminChapterOption,
	AdminIllustration
} from '../types';

function moment(id: string, overrides: Partial<AdminChapterMoment> = {}): AdminChapterMoment {
	return {
		id,
		chapterId: 'chapter-1',
		versionId: 'default',
		title: id,
		timestampSeconds: 100,
		illustrationId: null,
		sortOrder: 0,
		...overrides
	};
}

function track(id: string, overrides: Partial<StudioVolumeTrack> = {}): StudioVolumeTrack {
	return {
		id,
		chapterId: 'chapter-1',
		versionId: 'anna',
		title: id,
		audioUrl: `https://media.example/${id}.mp3`,
		durationSeconds: 300,
		...overrides
	};
}

function chapterOption(
	id: string,
	overrides: Partial<AdminChapterOption> = {}
): AdminChapterOption {
	return {
		id,
		chapterNumber: 1,
		title: id,
		durationSeconds: 200,
		parentChapterId: null,
		...overrides
	};
}

const versions: AdminAudioVersion[] = [
	{ id: 'default', label: 'Основная', description: null, sortOrder: 0 },
	{ id: 'anna', label: 'Анна', description: null, sortOrder: 1 }
];

function illustration(id: string, overrides: Partial<AdminIllustration> = {}): AdminIllustration {
	return {
		id,
		volumeId: 'volume-1',
		imageUrl: `/demo/${id}.webp`,
		blurhash: null,
		caption: null,
		sortOrder: 1,
		createdAt: null,
		updatedAt: null,
		...overrides
	};
}

describe('chapter studio moment filtering', () => {
	it('selects the chapter/version moments sorted by time then sort order', () => {
		const rows = [
			moment('late', { timestampSeconds: 200 }),
			moment('second', { timestampSeconds: 100, sortOrder: 2 }),
			moment('first', { timestampSeconds: 100, sortOrder: 1 }),
			moment('other-chapter', { chapterId: 'chapter-2' }),
			moment('other-version', { versionId: 'anna' })
		];
		assert.deepEqual(
			filterChapterMoments(rows, 'chapter-1', 'default').map((m) => m.id),
			['first', 'second', 'late']
		);
		assert.deepEqual(
			filterChapterMoments(rows, 'chapter-1', 'anna').map((m) => m.id),
			['other-version']
		);
		assert.deepEqual(filterChapterMoments(rows, 'chapter-1', 'default'), [
			rows[2],
			rows[1],
			rows[0]
		]);
	});

	it('treats an empty versionId as the default voice over', () => {
		assert.deepEqual(
			filterChapterMoments([moment('a', { versionId: '' })], 'chapter-1', 'default').map(
				(m) => m.id
			),
			['a']
		);
	});

	it('filters chapter version tracks and selects the active one', () => {
		const tracks = [
			track('a'),
			track('b', { versionId: 'boris' }),
			track('c', { chapterId: 'chapter-2' })
		];
		const available = chapterVersionTracks(tracks, 'chapter-1');
		assert.deepEqual(
			available.map((t) => t.id),
			['a', 'b']
		);
		assert.equal(activeChapterTrack(available, 'default'), null);
		assert.equal(activeChapterTrack(available, 'boris')?.id, 'b');
		assert.equal(activeChapterTrack(available, 'missing'), null);
	});

	it('resolves the audio source and duration from the active track', () => {
		const chapter = chapterOption('chapter-1', { audioUrl: 'chapter.mp3', durationSeconds: 250 });
		assert.equal(studioAudioSrc(null, chapter), 'chapter.mp3');
		assert.equal(
			studioAudioSrc(track('a', { durationSeconds: 400 }), chapter),
			'https://media.example/a.mp3'
		);
		assert.equal(studioChapterDuration(null, chapter), 250);
		assert.equal(studioChapterDuration(track('a', { durationSeconds: 400 }), chapter), 400);
		assert.equal(studioChapterDuration(null, null), 0);
		assert.equal(studioChapterDuration(track('a', { durationSeconds: -5 }), chapter), 0);
	});
});

describe('chapter studio seek geometry', () => {
	it('prefers the media duration when it is known', () => {
		assert.equal(effectiveStudioDuration(320, 300), 320);
		assert.equal(effectiveStudioDuration(0, 300), 300);
	});

	it('clamps seek targets to the duration', () => {
		assert.equal(clampStudioSeek(-5, 100), 0);
		assert.equal(clampStudioSeek(150, 100), 100);
		assert.equal(clampStudioSeek(50, 100), 50);
		assert.equal(clampStudioSeek(150, 0), 150);
		assert.equal(clampStudioSeek(-5, 0), 0);
	});

	it('maps pointer coordinates to a seek target', () => {
		assert.equal(studioSeekFromPointer(150, 100, 200, 60), 15);
		assert.equal(studioSeekFromPointer(50, 100, 200, 60), 0);
		assert.equal(studioSeekFromPointer(400, 100, 200, 60), 60);
		assert.equal(studioSeekFromPointer(150, 100, 0, 60), 0);
		assert.equal(studioSeekFromPointer(150, 100, 200, 0), 0);
	});

	it('computes the progress and marker percents', () => {
		assert.equal(studioProgressPercent(30, 120), 25);
		assert.equal(studioProgressPercent(-1, 120), 0);
		assert.equal(studioProgressPercent(200, 120), 100);
		assert.equal(studioProgressPercent(30, 0), 0);
		assert.equal(timelineMarkerPercent(30, 120), 25);
		assert.equal(timelineMarkerPercent(200, 120), 100);
		assert.equal(timelineMarkerPercent(-3, 120), 0);
		assert.equal(timelineMarkerPercent(30, 0), 0);
	});

	it('keeps the timecode input max and rounded draft seconds', () => {
		assert.equal(studioTimecodeMax(0), 86400);
		assert.equal(studioTimecodeMax(12.2), 13);
		assert.equal(momentTimecode(moment('a', { timestampSeconds: 12.6 })), 13);
	});
});

describe('chapter studio labels and validation messages', () => {
	it('resolves voice over labels', () => {
		assert.equal(studioVersionLabel('default', versions), 'Основная озвучка');
		assert.equal(studioVersionLabel('anna', versions), 'Анна');
		assert.equal(studioVersionLabel('missing', versions), 'missing');
	});

	it('labels illustration options from caption or order', () => {
		assert.equal(
			illustrationOptionLabel(illustration('a', { caption: 'Лес у реки', sortOrder: 3 })),
			'Лес у реки'
		);
		assert.equal(
			illustrationOptionLabel(illustration('a', { caption: 'Я'.repeat(40), sortOrder: 3 })),
			'Я'.repeat(32)
		);
		assert.equal(illustrationOptionLabel(illustration('a', { sortOrder: 3 })), 'Илл. № 3');
	});

	it('formats the delete confirmation description', () => {
		assert.equal(
			momentDeleteDescription(moment('a', { title: 'Встреча', timestampSeconds: 65 })),
			'Удалить таймкод «Встреча» (1:05)?'
		);
	});

	it('reads the submit error only when it is a non-empty string', () => {
		assert.equal(momentSaveFailureMessage({ error: 'Занято' }), 'Занято');
		assert.equal(momentSaveFailureMessage({ error: '' }), undefined);
		assert.equal(momentSaveFailureMessage({ error: 7 }), undefined);
		assert.equal(momentSaveFailureMessage(null), undefined);
		assert.equal(momentSaveFailureMessage('error'), undefined);
	});
});

describe('chapter studio selection fallbacks', () => {
	it('keeps a valid chapter selection or falls back to the first chapter', () => {
		const chapters = [chapterOption('a'), chapterOption('b')];
		assert.equal(resolveStudioChapterSelection(chapters, 'b'), 'b');
		assert.equal(resolveStudioChapterSelection(chapters, 'gone'), 'a');
		assert.equal(resolveStudioChapterSelection([], 'gone'), '');
	});

	it('falls back to the default version when the named one is gone', () => {
		const tracks = [track('a', { versionId: 'anna' })];
		assert.equal(resolveStudioVersionSelection(tracks, 'default'), 'default');
		assert.equal(resolveStudioVersionSelection(tracks, 'anna'), 'anna');
		assert.equal(resolveStudioVersionSelection(tracks, 'gone'), 'default');
		assert.equal(resolveStudioVersionSelection([], 'anna'), 'default');
	});
});
