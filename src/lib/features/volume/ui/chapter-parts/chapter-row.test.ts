import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineChapter, OfflineProgress } from '$lib/features/offline-db';
import type { ChapterAudioVersion } from './chapter-list';
import {
	buildChapterRowModel,
	isChapterCurrent,
	type ChapterPlaybackState,
	type ChapterRowInput
} from './chapter-row';

const chapter: OfflineChapter = {
	id: 'ch-1',
	volumeId: 'vol-1',
	chapterNumber: 2,
	title: 'Глава 2. Ночь',
	audioUrl: '/audio/ch-1.mp3',
	durationSeconds: 600,
	likesCount: 12
};

const versionTrack: ChapterAudioVersion = {
	id: 'ver-1',
	chapterId: 'ch-1',
	versionId: 'anna',
	title: 'Глава 2. Ночь — Анна',
	audioUrl: '/audio/ch-1-anna.mp3',
	durationSeconds: 700,
	audioSizeBytes: 123,
	chapterStart: 0,
	chapterEnd: 700
};

const idle: ChapterPlaybackState = {
	isCurrent: false,
	isPlaying: false,
	isLoading: false,
	currentTime: 0,
	duration: 0
};

function input(overrides: Partial<ChapterRowInput> = {}): ChapterRowInput {
	return {
		chapter,
		versionTrack: undefined,
		activeVersionId: 'default',
		partIndex: 0,
		isDefaultVersion: true,
		isPlayable: true,
		saved: undefined,
		liked: false,
		likeCount: 12,
		playback: idle,
		...overrides
	};
}

function saved(progressSeconds: number, isCompleted = false): OfflineProgress {
	return {
		chapterId: 'ch-1',
		progressSeconds,
		isCompleted,
		updatedAt: 1
	};
}

describe('isChapterCurrent', () => {
	it('matches chapter and selected version and ignores broadcasts', () => {
		assert.equal(isChapterCurrent({ id: 'ch-1', versionId: 'default' }, 'ch-1', 'default'), true);
		assert.equal(isChapterCurrent({ id: 'ch-1' }, 'ch-1', 'default'), true);
		assert.equal(isChapterCurrent({ id: 'ch-1', versionId: 'anna' }, 'ch-1', 'anna'), true);
		assert.equal(isChapterCurrent({ id: 'ch-1', versionId: 'anna' }, 'ch-1', 'default'), false);
		assert.equal(isChapterCurrent({ id: 'ch-1', versionId: 'anna' }, 'ch-2', 'anna'), false);
		assert.equal(isChapterCurrent({ id: 'ch-1', broadcastId: 'b-1' }, 'ch-1', 'default'), false);
		assert.equal(isChapterCurrent(null, 'ch-1', 'default'), false);
		assert.equal(isChapterCurrent(undefined, 'ch-1', 'default'), false);
	});
});

describe('buildChapterRowModel', () => {
	it('builds an idle default row with its duration', () => {
		const model = buildChapterRowModel(input());
		assert.equal(model.title, 'Глава 2. Ночь');
		assert.equal(model.isAvailable, true);
		assert.equal(model.isCurrent, false);
		assert.equal(model.isPlaying, false);
		assert.equal(model.isLoading, false);
		assert.equal(model.effectiveDuration, 600);
		assert.equal(model.currentTime, 0);
		assert.equal(model.progressPercent, 0);
		assert.deepEqual(model.status, { kind: 'duration', seconds: 600 });
		assert.equal(model.downloadVersion, undefined);
	});

	it('uses player state and duration for the current chapter', () => {
		const model = buildChapterRowModel(
			input({
				playback: {
					isCurrent: true,
					isPlaying: true,
					isLoading: true,
					currentTime: 150,
					duration: 300
				}
			})
		);
		assert.equal(model.isCurrent, true);
		assert.equal(model.isPlaying, true);
		assert.equal(model.isLoading, true);
		assert.equal(model.effectiveDuration, 300);
		assert.equal(model.currentTime, 150);
		assert.equal(model.progressPercent, 50);
		assert.deepEqual(model.status, { kind: 'current', seconds: 150, totalSeconds: 300 });
	});

	it('falls back to the chapter duration when the player reports zero', () => {
		const model = buildChapterRowModel(
			input({
				playback: { ...idle, isCurrent: true, currentTime: 100, duration: 0 }
			})
		);
		assert.equal(model.effectiveDuration, 600);
		assert.ok(Math.abs(model.progressPercent - 100 / 6) < 1e-9);
	});

	it('does not mark a non-current row as playing or loading', () => {
		const model = buildChapterRowModel(
			input({ playback: { ...idle, isPlaying: true, isLoading: true } })
		);
		assert.equal(model.isPlaying, false);
		assert.equal(model.isLoading, false);
	});

	it('shows completed and in-progress saved states', () => {
		const completed = buildChapterRowModel(input({ saved: saved(600, true) }));
		assert.deepEqual(completed.status, { kind: 'completed' });
		assert.equal(completed.currentTime, 600);
		assert.equal(completed.progressPercent, 100);

		const partial = buildChapterRowModel(input({ saved: saved(120) }));
		assert.deepEqual(partial.status, { kind: 'progress', seconds: 120, totalSeconds: 600 });
		assert.equal(partial.currentTime, 120);
		assert.equal(partial.progressPercent, 20);
	});

	it('uses the named version title, duration and download props', () => {
		const model = buildChapterRowModel(
			input({
				activeVersionId: 'anna',
				isDefaultVersion: false,
				versionTrack,
				partIndex: 2,
				liked: true,
				likeCount: 13
			})
		);
		assert.equal(model.title, 'Глава 2. Ночь — Анна');
		assert.equal(model.effectiveDuration, 700);
		assert.equal(model.partIndex, 2);
		assert.equal(model.liked, true);
		assert.equal(model.likeCount, 13);
		assert.deepEqual(model.downloadVersion, {
			versionId: 'anna',
			title: 'Глава 2. Ночь — Анна',
			audioUrl: '/audio/ch-1-anna.mp3',
			durationSeconds: 700,
			audioSizeBytes: 123
		});
	});

	it('marks a missing named-version track as unavailable', () => {
		const model = buildChapterRowModel(
			input({
				activeVersionId: 'anna',
				isDefaultVersion: false,
				isPlayable: false
			})
		);
		assert.equal(model.isAvailable, false);
		assert.equal(model.isPlayable, false);
		assert.deepEqual(model.status, { kind: 'unavailable', seconds: 600 });
		assert.equal(model.downloadVersion, undefined);
	});

	it('keeps the not-downloaded state distinguishable from a missing voiceover', () => {
		const model = buildChapterRowModel(input({ isPlayable: false }));
		assert.equal(model.isAvailable, true);
		assert.equal(model.isPlayable, false);
		assert.deepEqual(model.status, { kind: 'duration', seconds: 600 });
	});

	it('clamps progress percent into 0..100', () => {
		const model = buildChapterRowModel(
			input({
				playback: { ...idle, isCurrent: true, currentTime: 900, duration: 600 }
			})
		);
		assert.equal(model.progressPercent, 100);
	});
});
