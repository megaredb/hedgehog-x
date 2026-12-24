import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { getLocalTimeZoneLabel } from '$lib/shared/lib/utils';
import {
	BROADCAST_FILTERS,
	broadcastElapsedSeconds,
	broadcastFilterTabs,
	broadcastFormError,
	broadcastLivePercent,
	broadcastStatusLabel,
	broadcastStatusVariant,
	broadcastViewerNames,
	canPublishBroadcast,
	formatBroadcastDate,
	formatBroadcastDuration,
	parseBroadcastFilter,
	withBroadcastFilter,
	withBroadcastPage,
	withBroadcastSearch,
	type BroadcastStats
} from './admin-broadcasts';
import {
	BROADCAST_SSR_TIME_ZONE,
	broadcastEditDraft,
	broadcastStartInput,
	broadcastStartIso,
	broadcastTimeZoneLabel,
	defaultBroadcastStartInput
} from './broadcast-form';

const stats: BroadcastStats = {
	total: 12,
	live: 2,
	scheduled: 4,
	ended: 6,
	views: 120,
	uniqueViewers: 40,
	messages: 14
};

describe('admin broadcasts URL filters', () => {
	it('parses known status filters and falls back to all', () => {
		assert.equal(parseBroadcastFilter('live'), 'live');
		assert.equal(parseBroadcastFilter('scheduled'), 'scheduled');
		assert.equal(parseBroadcastFilter('ended'), 'ended');
		assert.equal(parseBroadcastFilter('all'), 'all');
		assert.equal(parseBroadcastFilter('unknown'), 'all');
		assert.equal(parseBroadcastFilter(null), 'all');
		assert.deepEqual(BROADCAST_FILTERS, ['all', 'live', 'scheduled', 'ended']);
	});

	it('switches the filter, keeps the search and drops the page', () => {
		const next = withBroadcastFilter('?q=эхо&filter=live&page=3', 'ended');
		assert.equal(next, 'q=%D1%8D%D1%85%D0%BE&filter=ended');
		const all = withBroadcastFilter('?q=эхо&filter=ended&page=2', 'all');
		assert.equal(all, 'q=%D1%8D%D1%85%D0%BE');
	});

	it('normalizes the search, keeps the filter and clears sort params', () => {
		const next = withBroadcastSearch(
			'?filter=scheduled&created=asc&updated=desc&page=4',
			'  тихий   ветер '
		);
		assert.equal(
			next,
			'filter=scheduled&q=%D1%82%D0%B8%D1%85%D0%B8%D0%B9+%D0%B2%D0%B5%D1%82%D0%B5%D1%80'
		);
		assert.equal(withBroadcastSearch('?q=old&filter=live', '   '), 'filter=live');
	});

	it('truncates a too long search to the shared 80 character limit', () => {
		const next = withBroadcastSearch('', 'x'.repeat(120));
		assert.equal(new URLSearchParams(next).get('q'), 'x'.repeat(80));
	});

	it('sets the page and removes it on the first page', () => {
		assert.equal(withBroadcastPage('?q=a&filter=live', 3), 'q=a&filter=live&page=3');
		assert.equal(withBroadcastPage('?q=a&filter=live&page=3', 1), 'q=a&filter=live');
		assert.equal(withBroadcastPage('', 0), '');
	});

	it('builds filter chips from the whole-search stats', () => {
		const tabs = broadcastFilterTabs(stats);
		assert.deepEqual(
			tabs.map((tab) => [tab.value, tab.count]),
			[
				['all', 12],
				['live', 2],
				['scheduled', 4],
				['ended', 6]
			]
		);
		assert.equal(tabs[0].label, adminStrings.broadcastsFilterAll);
		assert.equal(tabs[3].label, adminStrings.broadcastsFilterEnded);
	});
});

describe('admin broadcasts row formatting', () => {
	it('clamps elapsed seconds to the program duration', () => {
		const startedAt = new Date('2026-12-24T10:00:00Z');
		assert.equal(
			broadcastElapsedSeconds(
				{ startedAt, endedAt: null, durationSeconds: 3600 },
				Date.parse('2026-12-24T10:10:00Z')
			),
			600
		);
		assert.equal(
			broadcastElapsedSeconds(
				{ startedAt, endedAt: null, durationSeconds: 300 },
				Date.parse('2026-12-24T12:00:00Z')
			),
			300
		);
		assert.equal(
			broadcastElapsedSeconds(
				{ startedAt, endedAt: new Date('2026-12-24T10:05:00Z'), durationSeconds: 3600 },
				Date.parse('2026-12-24T12:00:00Z')
			),
			300
		);
		assert.equal(
			broadcastElapsedSeconds(
				{ startedAt: null, endedAt: null, durationSeconds: 3600 },
				Date.now()
			),
			0
		);
		assert.equal(
			broadcastElapsedSeconds(
				{ startedAt, endedAt: null, durationSeconds: 3600 },
				Date.parse('2026-12-24T09:00:00Z')
			),
			0
		);
	});

	it('computes the live progress percentage with a safe denominator', () => {
		assert.ok(Math.abs(broadcastLivePercent(600, 3600) - 100 / 6) < 1e-9);
		assert.equal(broadcastLivePercent(4000, 3600), 100);
		assert.equal(broadcastLivePercent(30, 0), 100);
	});

	it('formats short durations in minutes or hours', () => {
		assert.equal(formatBroadcastDuration(0), '0 ' + adminStrings.analyticsChartMinUnit);
		assert.equal(formatBroadcastDuration(59), '0 ' + adminStrings.analyticsChartMinUnit);
		assert.equal(formatBroadcastDuration(3600), '1:00');
		assert.equal(formatBroadcastDuration(3660), '1:01');
		assert.equal(formatBroadcastDuration(7325), '2:02');
		assert.equal(formatBroadcastDuration(-5), '0 ' + adminStrings.analyticsChartMinUnit);
		assert.equal(formatBroadcastDuration(120, 'мин'), '2 мин');
	});

	it('shortens a long viewers list to six names and a counter', () => {
		const names = ['Аня', 'Боря', 'Вера', 'Гена', 'Дима', 'Ева'];
		assert.equal(broadcastViewerNames(names.map((name) => ({ name }))), names.join(', '));
		assert.equal(
			broadcastViewerNames([...names, 'Жора', 'Зина'].map((name) => ({ name }))),
			names.join(', ') + adminStrings.broadcastsMoreNamesPrefix + '2'
		);
		assert.equal(broadcastViewerNames([]), '');
	});

	it('offers publishing only for a recorded ended broadcast without a publication date', () => {
		assert.equal(
			canPublishBroadcast({ kind: 'ended', saveRecording: true, publishedAt: null }),
			true
		);
		assert.equal(
			canPublishBroadcast({ kind: 'ended', saveRecording: false, publishedAt: null }),
			false
		);
		assert.equal(
			canPublishBroadcast({
				kind: 'ended',
				saveRecording: true,
				publishedAt: new Date('2026-12-24T12:00:00Z')
			}),
			false
		);
		assert.equal(
			canPublishBroadcast({ kind: 'live', saveRecording: true, publishedAt: null }),
			false
		);
		assert.equal(
			canPublishBroadcast({ kind: 'scheduled', saveRecording: true, publishedAt: null }),
			false
		);
	});

	it('maps broadcast kinds onto status badges and labels', () => {
		assert.equal(broadcastStatusVariant('live'), 'progress');
		assert.equal(broadcastStatusVariant('published'), 'ok');
		assert.equal(broadcastStatusVariant('ended'), 'warning');
		assert.equal(broadcastStatusVariant('scheduled'), 'info');
		assert.equal(broadcastStatusVariant('unknown'), 'info');
		assert.equal(broadcastStatusLabel('live'), adminStrings.broadcastsStatusLive);
		assert.equal(broadcastStatusLabel('published'), adminStrings.broadcastsStatusPublished);
		assert.equal(broadcastStatusLabel('ended'), adminStrings.broadcastsStatusEnded);
		assert.equal(broadcastStatusLabel('scheduled'), adminStrings.broadcastsStatusScheduled);
		assert.equal(broadcastStatusLabel('unknown'), adminStrings.broadcastsStatusScheduled);
	});

	it('formats dates in the given time zone and falls back to a dash', () => {
		assert.equal(
			formatBroadcastDate('2026-12-24T15:30:00.000Z', 'Europe/Moscow'),
			'24.12.2026, 18:30'
		);
		assert.equal(formatBroadcastDate(null), '—');
	});

	it('reads the error text from a page form result', () => {
		assert.equal(broadcastFormError({ error: 'Укажите название' }), 'Укажите название');
		assert.equal(broadcastFormError({ error: 400 }), '');
		assert.equal(broadcastFormError({ success: true }), '');
		assert.equal(broadcastFormError(null), '');
		assert.equal(broadcastFormError('error'), '');
		assert.equal(broadcastFormError(undefined), '');
	});
});

describe('admin broadcast form schedule helpers', () => {
	it('formats the default start one hour ahead in the given time zone', () => {
		assert.equal(
			defaultBroadcastStartInput(Date.UTC(2026, 11, 24, 10, 0), BROADCAST_SSR_TIME_ZONE),
			'2026-12-24T14:00'
		);
		assert.equal(
			defaultBroadcastStartInput(Date.UTC(2026, 11, 24, 23, 30), BROADCAST_SSR_TIME_ZONE),
			'2026-12-25T03:30'
		);
	});

	it('formats a row start for datetime-local input', () => {
		assert.equal(
			broadcastStartInput('2026-12-24T15:30:00.000Z', BROADCAST_SSR_TIME_ZONE),
			'2026-12-24T18:30'
		);
		assert.equal(
			broadcastStartInput(new Date('2026-12-24T15:30:00.000Z'), BROADCAST_SSR_TIME_ZONE),
			'2026-12-24T18:30'
		);
	});

	it('only converts the local input to ISO in the browser', () => {
		assert.equal(broadcastStartIso('2026-12-24T18:30', false), '');
		assert.equal(
			broadcastStartIso('2026-12-24T18:30', true),
			new Date(2026, 11, 24, 18, 30).toISOString()
		);
		assert.equal(broadcastStartIso('', true), '');
	});

	it('shows the local time zone label only in the browser', () => {
		assert.equal(broadcastTimeZoneLabel('2026-12-24T18:30', false), '');
		assert.equal(
			broadcastTimeZoneLabel('2026-12-24T18:30', true),
			getLocalTimeZoneLabel('2026-12-24T18:30')
		);
	});

	it('seeds the editor draft from the row and empties nullable fields', () => {
		const draft = broadcastEditDraft(
			{
				title: 'Эфир',
				chapterId: 'chapter-1',
				scheduledStartAt: new Date('2026-12-24T15:30:00.000Z'),
				coverUrl: null,
				description: null,
				saveRecording: true,
				publishAfterEnd: false,
				chatEnabled: true
			},
			BROADCAST_SSR_TIME_ZONE
		);
		assert.deepEqual(draft, {
			title: 'Эфир',
			chapterId: 'chapter-1',
			scheduledStartAt: '2026-12-24T18:30',
			coverUrl: '',
			description: '',
			saveRecording: true,
			publishAfterEnd: false,
			chatEnabled: true
		});
	});
});
