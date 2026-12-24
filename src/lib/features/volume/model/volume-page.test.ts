import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OfflineChapter } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import {
	buildVolumeVersionOptions,
	filterVisibleVolumes,
	findLatestTelegramChapter,
	findNextVolume,
	isDiscussionNearBottom,
	pickVolumeVersion,
	resolveVolumeChapters,
	resolveVolumeOgAudioUrl,
	resolveVolumeTab,
	volumePageUrl
} from './volume-page';

function makeChapter(id: string, overrides: Partial<OfflineChapter> = {}): OfflineChapter {
	return {
		id,
		volumeId: 'vol-1',
		chapterNumber: 1,
		title: 'Глава ' + id,
		audioUrl: '/audio/' + id + '.mp3',
		durationSeconds: 60,
		likesCount: 0,
		...overrides
	};
}

describe('resolveVolumeTab', () => {
	it('keeps the three non-default tabs', () => {
		assert.equal(resolveVolumeTab('bookmarks'), 'bookmarks');
		assert.equal(resolveVolumeTab('illustrations'), 'illustrations');
		assert.equal(resolveVolumeTab('comments'), 'comments');
	});

	it('falls back to chapters for missing or unknown values', () => {
		assert.equal(resolveVolumeTab(null), 'chapters');
		assert.equal(resolveVolumeTab(''), 'chapters');
		assert.equal(resolveVolumeTab('chapters'), 'chapters');
		assert.equal(resolveVolumeTab('unknown'), 'chapters');
	});
});

describe('buildVolumeVersionOptions', () => {
	it('returns only the default version when there are no alternative tracks', () => {
		const options = buildVolumeVersionOptions(
			[{ id: 'default', label: 'Новая', description: 'Основная' }],
			[{ versionId: 'default' }]
		);
		assert.deepEqual(options, [
			{
				id: 'default',
				label: strings.books.newVersionLabel,
				description: strings.books.newVersionDescription
			}
		]);
	});

	it('adds alternative versions with the old-version label override', () => {
		const options = buildVolumeVersionOptions(
			[
				{ id: 'default', label: 'Новая', description: null },
				{ id: 'old', label: 'Старая', description: 'Первая озвучка' },
				{ id: 'fan', label: 'Фанатская', description: null }
			],
			[{ versionId: 'default' }, { versionId: 'old' }]
		);
		assert.deepEqual(
			options.map((option) => option.id),
			['default', 'old', 'fan']
		);
		assert.equal(options[1].label, strings.books.oldVersionLabel);
		assert.equal(options[1].description, 'Первая озвучка');
		assert.equal(options[2].label, 'Фанатская');
		assert.equal(options[2].description, '');
	});

	it('hides alternatives when only default chapter tracks exist', () => {
		const options = buildVolumeVersionOptions(
			[{ id: 'old', label: 'Старая' }],
			[{ versionId: 'default' }]
		);
		assert.deepEqual(
			options.map((option) => option.id),
			['default']
		);
	});
});

describe('resolveVolumeChapters', () => {
	it('uses server chapters when the local Dexie list is empty', () => {
		const server = [makeChapter('a'), makeChapter('b')];
		assert.deepEqual(resolveVolumeChapters([], server), server);
		assert.deepEqual(resolveVolumeChapters([], undefined), []);
	});

	it('keeps local order and applies positive server durations only', () => {
		const local = [
			makeChapter('a', { durationSeconds: 10 }),
			makeChapter('b', { durationSeconds: 20 }),
			makeChapter('c', { durationSeconds: 30 })
		];
		const server = [
			makeChapter('b', { durationSeconds: 99 }),
			makeChapter('c', { durationSeconds: 0 }),
			makeChapter('a', { durationSeconds: -1 })
		];
		const result = resolveVolumeChapters(local, server);
		assert.deepEqual(
			result.map((chapter) => chapter.id),
			['a', 'b', 'c']
		);
		assert.equal(result[0].durationSeconds, 10);
		assert.equal(result[1].durationSeconds, 99);
		assert.equal(result[2].durationSeconds, 30);
		assert.notEqual(result[1], local[1]);
	});
});

describe('filterVisibleVolumes', () => {
	const volumes = [
		{ id: 'published', published: true },
		{ id: 'draft', published: false },
		{ id: 'legacy' }
	];

	it('hides unpublished volumes for regular viewers', () => {
		assert.deepEqual(
			filterVisibleVolumes(volumes, false).map((volume) => volume.id),
			['published', 'legacy']
		);
	});

	it('keeps unpublished volumes for admins', () => {
		assert.equal(filterVisibleVolumes(volumes, true).length, 3);
	});
});

describe('findNextVolume', () => {
	const volumes = [{ id: 'v1' }, { id: 'v2' }, { id: 'v3' }];

	it('returns the following volume in series order', () => {
		assert.deepEqual(findNextVolume(volumes, 'v2'), { id: 'v3' });
		assert.deepEqual(findNextVolume(volumes, 'v1'), { id: 'v2' });
	});

	it('returns null for the last or unknown volume', () => {
		assert.equal(findNextVolume(volumes, 'v3'), null);
		assert.equal(findNextVolume(volumes, 'missing'), null);
		assert.equal(findNextVolume(volumes, undefined), null);
	});
});

describe('findLatestTelegramChapter', () => {
	it('returns the last chapter with a valid Telegram discussion link', () => {
		const chapters = [
			makeChapter('a', { telegramPostUrl: 'https://t.me/hedgehogincoverlord/10' }),
			makeChapter('b', { telegramPostUrl: 'https://t.me/hedgehogincoverlord/20' }),
			makeChapter('c', { telegramPostUrl: null }),
			makeChapter('d', { telegramPostUrl: 'not a telegram link' })
		];
		assert.equal(findLatestTelegramChapter(chapters)?.id, 'b');
	});

	it('returns null when no chapter has a discussion', () => {
		assert.equal(findLatestTelegramChapter([makeChapter('a'), makeChapter('b')]), null);
		assert.equal(findLatestTelegramChapter([]), null);
	});
});

describe('pickVolumeVersion', () => {
	const options = [{ id: 'default' }, { id: 'old' }];

	it('returns a requested option that exists', () => {
		assert.equal(pickVolumeVersion('old', options, 'default'), 'old');
	});

	it('falls back for a missing or unknown version', () => {
		assert.equal(pickVolumeVersion('missing', options, 'default'), 'default');
		assert.equal(pickVolumeVersion(null, options, 'old'), 'old');
	});
});

describe('volumePageUrl', () => {
	it('drops tab and version query params for the defaults', () => {
		const result = volumePageUrl(
			'https://hedgehog.test/books/b1/v1?chapter=ch1&version=old&tab=bookmarks&ch=ch2&t=12#chapter-ch1',
			'chapters',
			'default'
		);
		const url = new URL(result, 'https://hedgehog.test');
		assert.equal(url.pathname, '/books/b1/v1');
		assert.equal(url.searchParams.get('tab'), null);
		assert.equal(url.searchParams.get('version'), null);
		assert.equal(url.searchParams.get('chapter'), 'ch1');
		assert.equal(url.searchParams.get('ch'), 'ch2');
		assert.equal(url.searchParams.get('t'), '12');
		assert.equal(url.hash, '#chapter-ch1');
	});

	it('writes non-default tab and version while keeping share params', () => {
		const result = volumePageUrl(
			'https://hedgehog.test/books/b1/v1?chapter=ch1&ch=ch2&t=12',
			'illustrations',
			'old'
		);
		const url = new URL(result, 'https://hedgehog.test');
		assert.equal(url.searchParams.get('tab'), 'illustrations');
		assert.equal(url.searchParams.get('version'), 'old');
		assert.equal(url.searchParams.get('chapter'), 'ch1');
		assert.equal(url.searchParams.get('ch'), 'ch2');
		assert.equal(url.searchParams.get('t'), '12');
	});
});

describe('resolveVolumeOgAudioUrl', () => {
	const chapters = [makeChapter('a', { audioUrl: '/a.mp3' }), makeChapter('b')];

	it('uses the current track of this volume when it has a URL', () => {
		assert.equal(
			resolveVolumeOgAudioUrl({ volumeId: 'vol-1', url: '/current.mp3' }, 'vol-1', chapters),
			'/current.mp3'
		);
	});

	it('falls back to the first chapter audio URL', () => {
		assert.equal(
			resolveVolumeOgAudioUrl({ volumeId: 'other', url: '/current.mp3' }, 'vol-1', chapters),
			'/a.mp3'
		);
		assert.equal(resolveVolumeOgAudioUrl(null, 'vol-1', chapters), '/a.mp3');
		assert.equal(resolveVolumeOgAudioUrl(null, 'vol-1', []), null);
	});
});

describe('isDiscussionNearBottom', () => {
	it('sticks within the 60px threshold and detaches further away', () => {
		assert.equal(isDiscussionNearBottom(1000, 880, 120), true);
		assert.equal(isDiscussionNearBottom(1000, 820, 120), true);
		assert.equal(isDiscussionNearBottom(1000, 819, 120), false);
		assert.equal(isDiscussionNearBottom(1000, 1200, 120), true);
	});
});
