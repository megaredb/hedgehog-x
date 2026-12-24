import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import { formatStatNumber } from '$lib/shared/lib/utils';
import {
	buildAvailableVersions,
	computeListenedStats,
	downloadsForVersion,
	formatCompactStat,
	formatLikeForms,
	formatLikeStat,
	formatListenTimeStat,
	formatOverallListenTime,
	formatTotalDuration,
	hasDownloadedInVolume,
	isDownloadInVolume,
	totalChapterDuration,
	versionChapterTotal,
	versionSizeBytes,
	volumeDownloadAction,
	volumeDownloadActionLabel,
	type VolumeDownloadRecord,
	type VolumeProgressRecord
} from './volumeHeaderModel';

const chapters = [
	{ id: 'ch-1', durationSeconds: 100 },
	{ id: 'ch-2', durationSeconds: 200 },
	{ id: 'ch-3', durationSeconds: 300 }
];

describe('volume header model', () => {
	it('builds the default version first and keeps unique custom versions in order', () => {
		assert.deepEqual(buildAvailableVersions([]), [
			{ id: 'default', label: strings.books.newVersionLabel }
		]);
		assert.deepEqual(
			buildAvailableVersions([
				{ versionId: 'old' },
				{ versionId: 'default' },
				{ versionId: 'old' },
				{ versionId: '' },
				{ versionId: 'alt' }
			]),
			[
				{ id: 'default', label: strings.books.newVersionLabel },
				{ id: 'old', label: strings.books.oldVersionLabel },
				{ id: 'alt', label: 'alt' }
			]
		);
	});

	it('formats compact stats and switches to the full ru-RU number', () => {
		assert.equal(formatCompactStat(999, false), formatStatNumber(999));
		assert.equal(formatCompactStat(1245, false), `1,2${strings.volume.statThousandShort}`);
		assert.equal(formatCompactStat(1_250_000, false), `1,3 ${strings.volume.statMillionShort}`);
		assert.equal(formatCompactStat(1245, true), formatStatNumber(1245));
		assert.equal(formatLikeStat(1245, false, true), formatCompactStat(1245, false));
		assert.equal(formatLikeStat(1245, false, false), '—');
	});

	it('pluralizes likes the same way in compact and expanded states', () => {
		assert.equal(formatLikeForms(1, false, true), strings.volume.likeForms[0]);
		assert.equal(formatLikeForms(2, false, true), strings.volume.likeForms[1]);
		assert.equal(formatLikeForms(1245, false, true), strings.volume.likeForms[2]);
		assert.equal(formatLikeForms(1245, true, true), strings.volume.likeForms[2]);
		assert.equal(formatLikeForms(21, true, true), strings.volume.likeForms[0]);
	});

	it('formats short, minute and hour listening totals', () => {
		assert.equal(formatOverallListenTime(0, false), `0 ${strings.volume.statSecShort}`);
		assert.equal(formatOverallListenTime(59.9, false), `59 ${strings.volume.statSecShort}`);
		assert.equal(formatOverallListenTime(60, false), `1 ${strings.volume.statMinShort}`);
		assert.equal(formatOverallListenTime(3600, false), `1 ${strings.volume.statHourShort}`);
		assert.equal(
			formatOverallListenTime(9_000_000, false),
			`2,5${strings.volume.statThousandShort} ${strings.volume.statHourShort}`
		);
		assert.equal(
			formatOverallListenTime(9_000_000, true),
			`${formatStatNumber(2500)} ${strings.volume.statHourShort}`
		);
		assert.equal(formatListenTimeStat(60, false, false), '—');
	});

	it('formats total volume duration with the existing copy', () => {
		assert.equal(formatTotalDuration(0), `0 ${strings.volume.statMinShort}`);
		assert.equal(formatTotalDuration(-5), `0 ${strings.volume.statMinShort}`);
		assert.equal(formatTotalDuration(30), `1 ${strings.volume.statMinShort}`);
		assert.equal(formatTotalDuration(3600), `1 ${strings.volume.statHourShort}`);
		assert.equal(
			formatTotalDuration(5400),
			`1 ${strings.volume.statHourShort} 30 ${strings.volume.statMinShort}`
		);
	});

	it('sums chapter durations and ignores missing values', () => {
		assert.equal(totalChapterDuration(chapters), 600);
		assert.equal(totalChapterDuration([{}, { durationSeconds: 20 }]), 20);
	});

	it('returns zero listening stats for an empty or zero-length volume', () => {
		assert.deepEqual(computeListenedStats([], [], []), { percent: 0, completedChapters: 0 });
		assert.deepEqual(computeListenedStats([{ id: 'ch-1', durationSeconds: 0 }], [], []), {
			percent: 0,
			completedChapters: 0
		});
	});

	it('merges server and local progress, preferring the larger value and any completion', () => {
		const server: VolumeProgressRecord[] = [
			{ chapterId: 'ch-1', progressSeconds: 50, isCompleted: false },
			{ chapterId: 'ch-2', progressSeconds: 10, isCompleted: true }
		];
		const local: VolumeProgressRecord[] = [
			{ chapterId: 'ch-1', progressSeconds: 80, isCompleted: false },
			{ chapterId: 'ch-2', progressSeconds: 150, isCompleted: false },
			{ chapterId: 'ch-3', progressSeconds: 30, isCompleted: false }
		];
		// ch-1: 80, ch-2 completed: 200, ch-3: 30 → 310/600 → 52%
		assert.deepEqual(computeListenedStats(chapters, server, local), {
			percent: 52,
			completedChapters: 1
		});
	});

	it('skips broadcast and version-qualified local progress unless a base chapter is given', () => {
		const local: VolumeProgressRecord[] = [
			{ chapterId: 'ch-1', progressSeconds: 100, isCompleted: true, broadcastId: 'b-1' },
			{ chapterId: 'broadcast-progress:b-2', progressSeconds: 100, isCompleted: true },
			{ chapterId: 'ch-1::old', progressSeconds: 50, isCompleted: false },
			{ chapterId: 'ch-2::old', progressSeconds: 100, isCompleted: true, baseChapterId: 'ch-2' }
		];
		// ch-1: 50, ch-2: 200 completed → 250/600 = 42%
		assert.deepEqual(computeListenedStats(chapters, [], local), {
			percent: 42,
			completedChapters: 1
		});
	});

	it('caps a chapter at its duration and ignores unknown chapters', () => {
		const local: VolumeProgressRecord[] = [
			{ chapterId: 'ch-1', progressSeconds: 999, isCompleted: false },
			{ chapterId: 'unknown', progressSeconds: 999, isCompleted: true }
		];
		assert.deepEqual(computeListenedStats(chapters, [], local), {
			percent: 17,
			completedChapters: 0
		});
	});

	it('sums audio bytes per version, falling back to probed sizes', () => {
		const volumeChapters = [
			{ audioUrl: '/a.mp3', audioSizeBytes: 100 },
			{ audioUrl: '/b.mp3', audioSizeBytes: null }
		];
		const versions = [
			{ versionId: 'old', audioUrl: '/old-a.mp3', audioSizeBytes: 40 },
			{ versionId: 'old', audioUrl: '/old-b.mp3' },
			{ versionId: 'alt', audioUrl: '/alt.mp3', audioSizeBytes: 7 }
		];
		const probed = (url: string) => (url === '/b.mp3' ? 50 : url === '/old-b.mp3' ? 60 : 0);
		assert.equal(versionSizeBytes('default', volumeChapters, versions, probed), 150);
		assert.equal(versionSizeBytes('old', volumeChapters, versions, probed), 100);
		assert.equal(versionSizeBytes('alt', volumeChapters, versions, probed), 7);
		assert.equal(versionSizeBytes('missing', volumeChapters, versions, probed), 0);
	});

	it('recognises downloads by volume or by chapter base id', () => {
		const chapterIds = new Set(['ch-1', 'ch-2']);
		assert.equal(
			isDownloadInVolume(
				{ chapterId: 'other', volumeId: 'vol-1', status: 'downloaded' },
				'vol-1',
				chapterIds
			),
			true
		);
		assert.equal(
			isDownloadInVolume(
				{ chapterId: 'ch-1::old', baseChapterId: 'ch-1', status: 'downloaded' },
				'vol-1',
				chapterIds
			),
			true
		);
		assert.equal(
			isDownloadInVolume({ chapterId: 'ch-2', status: 'downloaded' }, 'vol-1', chapterIds),
			true
		);
		assert.equal(
			isDownloadInVolume(
				{ chapterId: 'ch-9', volumeId: 'vol-2', status: 'downloaded' },
				'vol-1',
				chapterIds
			),
			false
		);
	});

	it('filters volume downloads by version and detects downloaded status', () => {
		const downloads: VolumeDownloadRecord[] = [
			{ chapterId: 'ch-1', volumeId: 'vol-1', status: 'downloaded' },
			{ chapterId: 'ch-1::old', baseChapterId: 'ch-1', versionId: 'old', status: 'queued' },
			{ chapterId: 'ch-2', volumeId: 'vol-1', versionId: 'old', status: 'downloaded' },
			{ chapterId: 'ch-9', volumeId: 'vol-2', status: 'downloaded' }
		];
		const chapterIds = new Set(['ch-1', 'ch-2']);
		assert.equal(downloadsForVersion(downloads, 'vol-1', chapterIds, 'default').length, 1);
		assert.equal(downloadsForVersion(downloads, 'vol-1', chapterIds, 'old').length, 2);
		assert.equal(hasDownloadedInVolume(downloads, 'vol-1', chapterIds), true);
		assert.equal(hasDownloadedInVolume(downloads, undefined, new Set()), false);
		assert.equal(hasDownloadedInVolume([downloads[1]], 'vol-1', chapterIds), false);
	});

	it('counts chapters in a version and picks the download button action', () => {
		const versions = [{ versionId: 'old' }, { versionId: 'old' }, { versionId: 'alt' }];
		assert.equal(versionChapterTotal('default', 13, versions), 13);
		assert.equal(versionChapterTotal('old', 13, versions), 2);
		assert.equal(versionChapterTotal('missing', 13, versions), 0);
		assert.equal(volumeDownloadAction(false, 1), 'download');
		assert.equal(volumeDownloadAction(true, 1), 'delete');
		assert.equal(volumeDownloadAction(true, 2), 'manage');
		assert.equal(volumeDownloadActionLabel('manage', 100), strings.volume.manageDownloadsBtn);
		assert.equal(volumeDownloadActionLabel('download', 0), strings.volume.downloadAllVolumeBtn);
		assert.equal(volumeDownloadActionLabel('delete', 0), strings.volume.deleteDownloadedVolume);
		assert.match(volumeDownloadActionLabel('download', 1024), /Скачать том \(/);
	});
});
