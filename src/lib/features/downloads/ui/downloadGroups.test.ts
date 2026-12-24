import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
	OfflineBook,
	OfflineChapter,
	OfflineDownload,
	OfflineVolume
} from '$lib/features/offline-db';
import type { DownloadStats } from '../model/downloadManager.svelte';
import { groupDownloadChapters, type DownloadGroupSourceItem } from './downloadGroups';

const book = (id: string): OfflineBook => ({
	id,
	title: `Книга ${id}`,
	coverUrl: '',
	status: 'published'
});

function volume(id: string, bookId = 'book-1'): OfflineVolume {
	return { id, bookId, volumeNumber: 1, title: `Том ${id}`, coverUrl: '', likesCount: 0 };
}

function item(
	id: string,
	volumeId: string,
	options: {
		versionId?: string;
		downloadVolumeId?: string;
		chapterBytes?: number | null;
		downloadBytes?: number;
		downloadChapterId?: string;
	} = {}
): DownloadGroupSourceItem {
	const chapter: OfflineChapter = {
		id,
		volumeId,
		chapterNumber: 1,
		title: `Глава ${id}`,
		audioUrl: `/audio/${id}.mp3`,
		durationSeconds: 60,
		audioSizeBytes: options.chapterBytes,
		likesCount: 0
	};
	const download: OfflineDownload = {
		chapterId: options.downloadChapterId ?? id,
		baseChapterId: id,
		versionId: options.versionId,
		volumeId: options.downloadVolumeId ?? volumeId,
		status: 'downloaded',
		totalBytes: options.downloadBytes
	};
	return { chapter, download };
}

const stats = (totalBytes: number): DownloadStats => ({
	percentage: totalBytes > 0 ? 100 : 0,
	downloadedBytes: totalBytes,
	totalBytes
});

describe('groupDownloadChapters', () => {
	it('groups by volume and version, preserving first-seen order', () => {
		const volumes = new Map([
			['vol-1', volume('vol-1')],
			['vol-2', volume('vol-2')]
		]);
		const books = new Map([['book-1', book('book-1')]]);
		const source = [
			item('ch-1', 'vol-1'),
			item('ch-2', 'vol-2'),
			item('ch-1-old', 'vol-1', { versionId: 'old' }),
			item('ch-3', 'vol-1')
		];
		const result = groupDownloadChapters(
			source,
			volumes,
			books,
			(download) =>
				stats(download.chapterId === 'ch-1' ? 10 : download.chapterId === 'ch-3' ? 30 : 20),
			(volumeId) => volumeId === 'vol-1'
		);

		assert.deepEqual(
			result.map((group) => `${group.volumeId}:${group.versionId}`),
			['vol-1:default', 'vol-2:default', 'vol-1:old']
		);
		assert.equal(result[0].items.length, 2);
		assert.deepEqual(
			result[0].items.map((entry) => entry.chapter.id),
			['ch-1', 'ch-3']
		);
		assert.equal(result[0].items[0].stats.totalBytes, 10);
		assert.equal(result[0].totalBytes, 40);
		assert.equal(result[0].volume?.title, 'Том vol-1');
		assert.equal(result[0].book?.id, 'book-1');
		assert.equal(result[0].hasMultipleVersions, true);
		assert.equal(result[1].hasMultipleVersions, false);
		assert.equal(result[2].versionId, 'old');
		assert.equal(result[2].items.length, 1);
	});

	it('falls back to download and chapter sizes when progress has no total', () => {
		const source = [
			item('a', 'vol-1', { chapterBytes: 444, downloadBytes: 555 }),
			item('b', 'vol-1', { chapterBytes: 333, downloadBytes: 0 }),
			item('c', 'vol-1'),
			item('d', 'vol-1', { chapterBytes: 444, downloadBytes: 999 })
		];
		const [group] = groupDownloadChapters(source, new Map(), new Map(), (download) =>
			download.chapterId === 'd' ? stats(100) : stats(0)
		);
		assert.deepEqual(
			group.items.map((entry) => entry.stats.totalBytes),
			[0, 0, 0, 100]
		);
		assert.equal(group.totalBytes, 555 + 333 + 100);
	});

	it('uses chapter volume for downloads without a volumeId and tolerates missing entities', () => {
		const source = [item('ch-1', 'vol-1', { downloadVolumeId: '' }), item('ch-2', 'vol-missing')];
		const groups = groupDownloadChapters(source, new Map(), new Map(), () => stats(1));
		assert.equal(groups.length, 2);
		assert.equal(groups[0].volumeId, 'vol-1');
		assert.equal(groups[0].volume, undefined);
		assert.equal(groups[0].book, undefined);
		assert.equal(groups[1].volumeId, 'vol-missing');
		assert.equal(groups[1].versionId, 'default');
	});
});
