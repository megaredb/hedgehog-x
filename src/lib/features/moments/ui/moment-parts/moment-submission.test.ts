import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineChapter } from '$lib/features/offline-db';
import {
	MOMENT_DEFAULT_MAX_DURATION,
	MOMENT_TITLE_MAX_LENGTH,
	groupMomentChapters,
	momentCaptionTitle,
	momentMaxDuration,
	momentSubmissionPayload,
	momentValidationError,
	toggleMomentIllustration
} from './moment-submission';

const chapter = (id: string, volumeId: string): OfflineChapter => ({
	id,
	volumeId,
	chapterNumber: 1,
	title: id,
	audioUrl: '',
	durationSeconds: 100,
	likesCount: 0
});

describe('groupMomentChapters', () => {
	it('groups chapters by volume keeping order', () => {
		const groups = groupMomentChapters(
			[chapter('ch-1', 'vol-1'), chapter('ch-2', 'vol-2'), chapter('ch-3', 'vol-1')],
			{ 'vol-1': 'Первый том', 'vol-2': 'Второй том' }
		);
		assert.deepEqual(
			groups.map((group) => ({
				id: group.id,
				title: group.title,
				chapters: group.chapters.map((item) => item.id)
			})),
			[
				{ id: 'vol-1', title: 'Первый том', chapters: ['ch-1', 'ch-3'] },
				{ id: 'vol-2', title: 'Второй том', chapters: ['ch-2'] }
			]
		);
	});

	it('falls back to an empty title and an empty list', () => {
		assert.deepEqual(groupMomentChapters([], {}), []);
		const [group] = groupMomentChapters([chapter('ch-1', 'vol-x')], {});
		assert.equal(group.title, '');
	});
});

describe('momentMaxDuration', () => {
	it('rounds a positive duration up', () => {
		assert.equal(momentMaxDuration(1532.2), 1533);
		assert.equal(momentMaxDuration(1), 1);
	});

	it('falls back to a day for absent or non-positive durations', () => {
		assert.equal(momentMaxDuration(null), MOMENT_DEFAULT_MAX_DURATION);
		assert.equal(momentMaxDuration(undefined), MOMENT_DEFAULT_MAX_DURATION);
		assert.equal(momentMaxDuration(0), MOMENT_DEFAULT_MAX_DURATION);
		assert.equal(momentMaxDuration(-5), MOMENT_DEFAULT_MAX_DURATION);
	});
});

describe('momentValidationError', () => {
	it('requires a chapter and a non-blank title', () => {
		assert.equal(momentValidationError({ chapterId: '', title: 'Момент' }), 'Выберите главу');
		assert.equal(
			momentValidationError({ chapterId: 'ch-1', title: '   ' }),
			'Укажите название момента'
		);
		assert.equal(momentValidationError({ chapterId: 'ch-1', title: 'Момент' }), null);
	});
});

describe('momentSubmissionPayload', () => {
	it('trims fields and applies nullable defaults', () => {
		assert.deepEqual(
			momentSubmissionPayload({
				chapterId: 'ch-1',
				title: '  Момент  ',
				timestampSeconds: 125,
				note: '  '
			}),
			{
				chapterId: 'ch-1',
				versionId: 'default',
				illustrationId: null,
				title: 'Момент',
				timestampSeconds: 125,
				note: null
			}
		);
	});

	it('keeps the chosen version, illustration and note', () => {
		assert.deepEqual(
			momentSubmissionPayload({
				chapterId: 'ch-1',
				versionId: 'alt',
				illustrationId: 'ill-1',
				title: 'Момент',
				timestampSeconds: 0,
				note: '  Уточнение  '
			}),
			{
				chapterId: 'ch-1',
				versionId: 'alt',
				illustrationId: 'ill-1',
				title: 'Момент',
				timestampSeconds: 0,
				note: 'Уточнение'
			}
		);
	});
});

describe('moment illustration selection', () => {
	it('toggles the clicked illustration', () => {
		assert.equal(toggleMomentIllustration('', 'ill-1'), 'ill-1');
		assert.equal(toggleMomentIllustration('ill-1', 'ill-2'), 'ill-2');
		assert.equal(toggleMomentIllustration('ill-1', 'ill-1'), '');
	});

	it('uses a caption as the initial title and caps it at the input limit', () => {
		assert.equal(momentCaptionTitle('Старая карта'), 'Старая карта');
		assert.equal(momentCaptionTitle(null), '');
		assert.equal(momentCaptionTitle(undefined), '');
		assert.equal(momentCaptionTitle('я'.repeat(300)).length, MOMENT_TITLE_MAX_LENGTH);
	});
});
