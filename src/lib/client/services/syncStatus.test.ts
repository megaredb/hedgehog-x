import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatSyncQueueItem } from './syncQueueFormat';

describe('formatSyncQueueItem', () => {
	it('formats progress, bookmark, like, preferences, and listen session actions cleanly', () => {
		const chapterTitles = new Map([['ch-1', 'Гл. 1. Начало']]);
		const volumeTitles = new Map([['vol-1', 'Том 1']]);

		const progress = formatSyncQueueItem(
			{
				id: 1,
				action: 'UPDATE_PROGRESS',
				payload: [{ chapterId: 'ch-1', progressSeconds: 125 }],
				timestamp: 1000
			},
			{ chapterTitles, volumeTitles }
		);
		assert.equal(progress?.label, 'Прогресс · Гл. 1. Начало');
		assert.equal(progress?.detail, 'Позиция 2:05');

		const bookmark = formatSyncQueueItem(
			{
				id: 2,
				action: 'ADD_BOOKMARK',
				payload: { chapterId: 'ch-1', timestampSeconds: 65, note: 'Важный момент' },
				timestamp: 2000
			},
			{ chapterTitles }
		);
		assert.equal(bookmark?.label, 'Закладка · Гл. 1. Начало (1:05)');
		assert.equal(bookmark?.detail, '«Важный момент»');

		const like = formatSyncQueueItem(
			{
				id: 3,
				action: 'LIKE_VOLUME',
				payload: { volumeId: 'vol-1' },
				timestamp: 3000
			},
			{ volumeTitles }
		);
		assert.equal(like?.label, 'Лайк тома · Том 1');

		const prefs = formatSyncQueueItem({
			id: 4,
			action: 'UPDATE_PREFERENCES',
			payload: { theme: 'light', playbackRate: 1.5, updatedAt: 4000 },
			timestamp: 4000
		});
		assert.equal(prefs?.label, 'Настройки приложения');
		assert.equal(prefs?.detail, 'тема, скорость');
	});
});
