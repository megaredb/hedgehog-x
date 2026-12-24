import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { EnrichedHistoryEntry } from '$lib/features/client';
import type { OfflineProgress } from '$lib/features/offline-db';
import { strings } from '$lib/shared/constants';
import {
	broadcastResumeHref,
	groupHistoryByDay,
	historyListenedDelta,
	historyProgress,
	historyResumePosition,
	historySessionTime,
	legacyProgressToHistory
} from './history-view';

function entry(overrides: Partial<EnrichedHistoryEntry> = {}): EnrichedHistoryEntry {
	return {
		id: 'h-1',
		chapterId: 'ch-1',
		startedAt: 1000,
		endedAt: 2000,
		startPositionSeconds: 0,
		endPositionSeconds: 300,
		listenedSeconds: 0,
		isCompleted: false,
		hasMultipleVersions: false,
		...overrides
	};
}

describe('history view helpers', () => {
	it('maps legacy progress to a history entry with an isLegacy flag', () => {
		const progress: OfflineProgress = {
			chapterId: 'ch-1:alt',
			baseChapterId: 'ch-1',
			versionId: 'alt',
			progressSeconds: 240,
			isCompleted: true,
			updatedAt: 5000,
			broadcastId: 'bc-1',
			broadcastTitle: 'Эфир',
			broadcastHref: '/broadcasts/bc-1'
		};
		const result = legacyProgressToHistory(progress);
		assert.equal(result.isLegacy, true);
		assert.equal(result.id, 'legacy:ch-1:alt');
		assert.equal(result.chapterId, 'ch-1');
		assert.equal(result.versionId, 'alt');
		assert.equal(result.endedAt, 5000);
		assert.equal(result.endPositionSeconds, 240);
		assert.equal(result.isCompleted, true);
		assert.equal(result.broadcastTitle, 'Эфир');
		assert.equal(result.broadcastHref, '/broadcasts/bc-1');
	});

	it('fills legacy defaults from missing optional progress fields', () => {
		const result = legacyProgressToHistory({
			chapterId: 'ch-2',
			progressSeconds: 10,
			isCompleted: false,
			updatedAt: 0
		});
		assert.equal(result.versionId, 'default');
		assert.equal(result.chapterId, 'ch-2');
		assert.equal(result.startedAt, 0);
		assert.equal(result.listenedSeconds, 0);
	});

	it('computes progress percent and finished state', () => {
		const item = entry({
			chapter: {
				id: 'ch-1',
				volumeId: 'vol-1',
				chapterNumber: 1,
				title: 'Глава 1',
				audioUrl: '/a.mp3',
				durationSeconds: 400,
				likesCount: 0
			},
			endPositionSeconds: 200
		});
		assert.deepEqual(historyProgress(item), { duration: 400, percent: 50, isFinished: false });
		assert.equal(
			historyProgress(entry({ endPositionSeconds: 380, chapter: item.chapter })).percent,
			95
		);
		assert.equal(
			historyProgress(entry({ endPositionSeconds: 380, chapter: item.chapter })).isFinished,
			true
		);
		assert.equal(historyProgress(entry({ isCompleted: true })).isFinished, true);
		assert.equal(
			historyProgress(entry({ broadcastDurationSeconds: 100, endPositionSeconds: 500 })).percent,
			100
		);
		assert.equal(historyProgress(entry({ endPositionSeconds: 1 })).duration, 1);
	});

	it('formats the session time and hides what is missing', () => {
		assert.equal(historySessionTime(0), '');
		assert.match(historySessionTime(new Date(2026, 0, 1, 9, 5).getTime()), /^\d{2}:\d{2}$/);
	});

	it('formats the listened delta with a 30 second threshold', () => {
		const prefix = strings.history.listenedPrefix;
		assert.equal(historyListenedDelta(0), '');
		assert.equal(historyListenedDelta(29), '');
		assert.equal(historyListenedDelta(30), `${prefix} 1 мин`);
		assert.equal(historyListenedDelta(120), `${prefix} 2 мин`);
		assert.equal(historyListenedDelta(3600), `${prefix} 1 ч`);
		assert.equal(historyListenedDelta(5400), `${prefix} 1 ч 30 мин`);
	});

	it('builds broadcast resume links and restarts completed sessions', () => {
		const base = entry({
			broadcastHref: '/broadcasts/bc-1',
			endPositionSeconds: 123.7
		});
		assert.equal(broadcastResumeHref(base), '/broadcasts/bc-1?t=123');
		assert.equal(broadcastResumeHref(base, true), '/broadcasts/bc-1?t=123&autoplay=1');
		assert.equal(
			broadcastResumeHref(entry({ broadcastHref: '/b?x=1', isCompleted: true })),
			'/b?x=1&t=0'
		);
		assert.equal(broadcastResumeHref(entry()), '#');
		assert.equal(historyResumePosition(entry({ endPositionSeconds: 42 })), 42);
		assert.equal(historyResumePosition(entry({ isCompleted: true, endPositionSeconds: 42 })), 0);
	});

	it('groups consecutive entries by day heading', () => {
		const items = [
			entry({ id: 'a', endedAt: 300 }),
			entry({ id: 'b', endedAt: 350 }),
			entry({ id: 'c', endedAt: 200 }),
			entry({ id: 'd', endedAt: 100 }),
			entry({ id: 'e', endedAt: 0 })
		];
		const headingFor = (timestamp: number) => (timestamp >= 300 ? 'Сегодня' : 'Вчера');
		const groups = groupHistoryByDay(items, headingFor);
		assert.deepEqual(
			groups.map((group) => [group.heading, group.items.map((item) => item.id)]),
			[
				['Сегодня', ['a', 'b']],
				['Вчера', ['c', 'd']],
				['Ранее', ['e']]
			]
		);
		assert.deepEqual(groupHistoryByDay([], headingFor), []);
	});
});
