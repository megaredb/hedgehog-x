import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyStatId, padDailyBreakdown } from '$lib/entities/analytics/stats';

describe('buildDailyStatId version normalization', () => {
	it('uses the shared audio-version contract for overlong version ids', () => {
		const overlong = 'v'.repeat(65);
		assert.equal(
			buildDailyStatId('2026-01-01', 'book', 'chapter', 'user', overlong),
			buildDailyStatId('2026-01-01', 'book', 'chapter', 'user', 'default')
		);
		assert.equal(
			buildDailyStatId('2026-01-01', 'book', 'chapter', 'user', ` ${'v'.repeat(64)} `),
			buildDailyStatId('2026-01-01', 'book', 'chapter', 'user', 'v'.repeat(64))
		);
	});

	it('keeps named versions distinct from default', () => {
		assert.notEqual(
			buildDailyStatId('2026-01-01', 'book', 'chapter', 'user', 'old'),
			buildDailyStatId('2026-01-01', 'book', 'chapter', 'user', 'default')
		);
	});
});

describe('padDailyBreakdown', () => {
	it('returns empty array when input has no rows', () => {
		assert.deepEqual(padDailyBreakdown([], 30, new Date('2026-11-28T12:00:00Z')), []);
	});

	it('fills missing days with zeros over the requested window', () => {
		const result = padDailyBreakdown(
			[
				{ date: '2026-11-26', totalSeconds: 1800, sessionsCount: 2 },
				{ date: '2026-11-28', totalSeconds: 3600, sessionsCount: 4 }
			],
			5,
			new Date('2026-11-28T12:00:00Z')
		);

		assert.equal(result.length, 5);
		assert.deepEqual(
			result.map((d) => ({
				date: d.date,
				totalSeconds: d.totalSeconds,
				sessionsCount: d.sessionsCount
			})),
			[
				{ date: '2026-11-24', totalSeconds: 0, sessionsCount: 0 },
				{ date: '2026-11-25', totalSeconds: 0, sessionsCount: 0 },
				{ date: '2026-11-26', totalSeconds: 1800, sessionsCount: 2 },
				{ date: '2026-11-27', totalSeconds: 0, sessionsCount: 0 },
				{ date: '2026-11-28', totalSeconds: 3600, sessionsCount: 4 }
			]
		);
		assert.equal(result[2].minutes, 30);
		assert.equal(result[2].hours, 0.5);
		assert.equal(result[4].hours, 1);
	});
});
