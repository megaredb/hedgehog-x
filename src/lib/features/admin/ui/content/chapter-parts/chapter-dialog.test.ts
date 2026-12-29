import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import {
	archiveAudioHint,
	buildChapterCanonicalUrl,
	buildParentChapterOptions,
	buildVersionLabelMap,
	buildVersionOptions,
	chapterDialogValues,
	chapterFileName,
	chapterRangeLabel,
	chapterVersionLabel,
	formatChapterDate,
	isPromoteDisabled,
	normalizePartOrder,
	promoteTrackTitle
} from './chapter-dialog';
import type {
	AdminArchiveTrack,
	AdminAudioVersion,
	AdminChapter,
	AdminChapterOption
} from '../types';

function chapter(overrides: Partial<AdminChapter> = {}): AdminChapter {
	return {
		id: 'chapter-1',
		volumeId: 'volume-1',
		chapterNumber: 7,
		parentChapterId: null,
		partOrder: null,
		title: 'Встреча у реки',
		audioUrl: 'https://media.example/chapter-1.mp3',
		audioSizeBytes: 1024,
		durationSeconds: 600,
		telegramPostUrl: 'https://t.me/post/1',
		published: true,
		createdAt: null,
		updatedAt: null,
		...overrides
	};
}

function option(id: string, overrides: Partial<AdminChapterOption> = {}): AdminChapterOption {
	return {
		id,
		chapterNumber: 1,
		title: id,
		durationSeconds: 100,
		parentChapterId: null,
		...overrides
	};
}

function version(id: string, label = id): AdminAudioVersion {
	return { id, label, description: null, sortOrder: 0 };
}

function archiveTrack(overrides: Partial<AdminArchiveTrack> = {}): AdminArchiveTrack {
	return {
		id: 'track-1',
		chapterId: 'chapter-1',
		versionId: 'old',
		title: 'Старая озвучка',
		audioUrl: 'https://media.example/old.mp3',
		audioSizeBytes: null,
		durationSeconds: 300,
		telegramPostUrl: null,
		chapterStart: 7,
		chapterEnd: 7,
		createdAt: null,
		chapterNumber: 7,
		chapterTitle: 'Встреча у реки',
		chapterAudioUrl: 'https://media.example/chapter-1.mp3',
		...overrides
	};
}

describe('chapter dialog values', () => {
	it('returns defaults for a new chapter', () => {
		assert.deepEqual(chapterDialogValues(null), {
			chapterNumber: 1,
			title: '',
			parentChapterId: '',
			partOrder: 1,
			durationSeconds: 0,
			audioSizeBytes: null,
			published: false,
			audioUrl: '',
			archiveTitle: '',
			archiveDurationSeconds: 0,
			archiveAudioSizeBytes: null
		});
	});

	it('restores the edited chapter and defaults the part order', () => {
		assert.deepEqual(chapterDialogValues(chapter()), {
			chapterNumber: 7,
			title: 'Встреча у реки',
			parentChapterId: '',
			partOrder: 1,
			durationSeconds: 600,
			audioSizeBytes: 1024,
			published: true,
			audioUrl: 'https://media.example/chapter-1.mp3',
			archiveTitle: 'Встреча у реки',
			archiveDurationSeconds: 600,
			archiveAudioSizeBytes: 1024
		});

		assert.equal(
			chapterDialogValues(chapter({ parentChapterId: 'parent-1', partOrder: null })).partOrder,
			2
		);
		assert.equal(chapterDialogValues(chapter({ partOrder: 3 })).partOrder, 3);
	});

	it('normalizes the part order on parent change', () => {
		assert.equal(normalizePartOrder('', 5), 1);
		assert.equal(normalizePartOrder('parent-1', 1), 2);
		assert.equal(normalizePartOrder('parent-1', '1'), 2);
		assert.equal(normalizePartOrder('parent-1', 3), 3);
		assert.equal(normalizePartOrder('parent-1', '0'), 2);
		assert.equal(normalizePartOrder('parent-1', '4'), '4');
	});
});

describe('chapter dialog options and labels', () => {
	it('keeps only top-level chapters other than the edited one', () => {
		const options = buildParentChapterOptions(
			[
				option('root-1'),
				option('child-1', { parentChapterId: 'root-1' }),
				option('self'),
				option('root-2')
			],
			'self'
		);
		assert.deepEqual(
			options.map((item) => item.id),
			['root-1', 'root-2']
		);
	});

	it('builds archive version options with the legacy slot first', () => {
		const options = buildVersionOptions([version('default'), version('anna', 'Анна')]);
		assert.deepEqual(options, [
			{ id: 'old', label: adminStrings.chapterOldVersionLabel },
			{ id: 'anna', label: 'Анна' }
		]);
		assert.equal(buildVersionOptions([version('old'), version('anna')]).length, 2);
	});

	it('resolves version labels with the old-version fallback', () => {
		const labels = buildVersionLabelMap([version('old', 'Старая'), version('anna', 'Анна')]);
		assert.equal(chapterVersionLabel('anna', labels), 'Анна');
		assert.equal(chapterVersionLabel('old', labels), 'Старая');
		assert.equal(chapterVersionLabel('old', new Map()), adminStrings.chapterOldVersionLabel);
		assert.equal(chapterVersionLabel('unknown', new Map()), 'unknown');
	});

	it('formats a single or combined chapter range', () => {
		assert.equal(chapterRangeLabel(archiveTrack()), 'Глава 7');
		assert.equal(chapterRangeLabel(archiveTrack({ chapterStart: 4, chapterEnd: 6 })), 'Главы 4–6');
	});

	it('formats dates and file names defensively', () => {
		assert.equal(formatChapterDate(null), '');
		assert.equal(formatChapterDate('not-a-date'), '');
		assert.match(formatChapterDate(new Date(2026, 0, 15)), /2026/);
		assert.equal(chapterFileName(''), '—');
		assert.equal(chapterFileName('https://media.example/dir/a%20b.mp3'), 'a b.mp3');
		assert.equal(chapterFileName('not a url'), 'not a url');
	});
});

describe('archive track promotion and urls', () => {
	it('disables promotion of combined tracks and the current file', () => {
		const current = 'https://media.example/chapter-1.mp3';
		assert.equal(isPromoteDisabled(archiveTrack(), current), false);
		assert.equal(isPromoteDisabled(archiveTrack({ audioUrl: current }), current), true);
		assert.equal(
			isPromoteDisabled(archiveTrack({ chapterStart: 4, chapterEnd: 6 }), current),
			true
		);
		assert.equal(
			isPromoteDisabled(archiveTrack({ chapterStart: 1, chapterEnd: 3 }), current),
			true
		);
		assert.equal(isPromoteDisabled(archiveTrack(), 'https://media.example/other.mp3'), false);
	});

	it('explains a promoted track state', () => {
		const current = 'https://media.example/chapter-1.mp3';
		assert.equal(
			promoteTrackTitle(archiveTrack({ chapterStart: 4, chapterEnd: 6 }), current),
			adminStrings.chapterPromoteDisabledCombined
		);
		assert.equal(
			promoteTrackTitle(archiveTrack({ audioUrl: current }), current),
			adminStrings.chapterPromoteDisabledSame
		);
		assert.equal(promoteTrackTitle(archiveTrack(), current), adminStrings.chapterPromoteTitle);
	});

	it('builds the canonical chapter URL', () => {
		assert.equal(buildChapterCanonicalUrl('', 'volume-1', 'chapter-1', 'https://x'), '');
		assert.equal(
			buildChapterCanonicalUrl('book-1', 'volume-1', '', 'https://x'),
			'https://x/books/book-1/volume-1'
		);
		assert.equal(
			buildChapterCanonicalUrl('book-1', 'volume-1', 'id with space', 'https://x'),
			'https://x/books/book-1/volume-1?chapter=id%20with%20space'
		);
	});

	it('builds the archive audio hint', () => {
		assert.equal(
			archiveAudioHint('https://media.example/old.mp3', 125, 1024 * 1024, 600),
			'old.mp3 · 2:05 · 1.0 МБ'
		);
		assert.equal(
			archiveAudioHint('', 0, null, 600),
			`${adminStrings.chapterArchiveUseCurrentHintPrefix}10:00)`
		);
		assert.equal(
			archiveAudioHint('https://media.example/old.mp3', 125, null, 600),
			'old.mp3 · 2:05'
		);
	});
});
