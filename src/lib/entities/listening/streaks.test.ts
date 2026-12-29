import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	calculateStreak,
	formatStreakDate,
	formatStreakPeriod,
	isValidDateKey,
	moscowDateKey
} from '$lib/entities/listening/streaks';

describe('moscowDateKey', () => {
	it('rolls over to the next day at Moscow midnight (UTC+3)', () => {
		assert.equal(moscowDateKey(new Date('2026-12-21T20:59:59Z')), '2026-12-21');
		assert.equal(moscowDateKey(new Date('2026-12-21T21:00:00Z')), '2026-12-22');
		assert.equal(moscowDateKey(new Date('2027-01-01T00:30:00+03:00')), '2027-01-01');
	});
});

describe('calculateStreak', () => {
	it('returns an empty summary when there are no dates', () => {
		assert.deepEqual(calculateStreak([], '2026-12-22'), {
			current: 0,
			max: 0,
			maxPeriodStart: null,
			maxPeriodEnd: null
		});
	});

	it('counts a run that ends today as current and maximum', () => {
		assert.deepEqual(calculateStreak(['2026-12-22', '2026-12-20', '2026-12-21'], '2026-12-22'), {
			current: 3,
			max: 3,
			maxPeriodStart: '2026-12-20',
			maxPeriodEnd: '2026-12-22'
		});
	});

	it('keeps the current streak alive when the latest activity was yesterday', () => {
		assert.deepEqual(calculateStreak(['2026-12-20', '2026-12-21'], '2026-12-22'), {
			current: 2,
			max: 2,
			maxPeriodStart: '2026-12-20',
			maxPeriodEnd: '2026-12-21'
		});
	});

	it('resets current to zero when the last activity is older than yesterday', () => {
		assert.deepEqual(calculateStreak(['2026-12-17', '2026-12-18', '2026-12-19'], '2026-12-22'), {
			current: 0,
			max: 3,
			maxPeriodStart: '2026-12-17',
			maxPeriodEnd: '2026-12-19'
		});
	});

	it('reports the latest period when several runs share the maximum', () => {
		assert.deepEqual(
			calculateStreak(
				[
					'2026-01-01',
					'2026-01-02',
					'2026-01-10',
					'2026-01-11',
					'2026-01-12',
					'2026-01-20',
					'2026-01-21'
				],
				'2026-01-25'
			),
			{
				current: 0,
				max: 3,
				maxPeriodStart: '2026-01-10',
				maxPeriodEnd: '2026-01-12'
			}
		);
	});

	it('handles duplicates, invalid keys, single days and month/year boundaries', () => {
		assert.deepEqual(
			calculateStreak(
				['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-01', 'bad', '2026-02-30'],
				'2027-01-01'
			),
			{
				current: 3,
				max: 3,
				maxPeriodStart: '2026-12-30',
				maxPeriodEnd: '2027-01-01'
			}
		);
		assert.deepEqual(calculateStreak(['2026-12-31'], '2026-12-31'), {
			current: 1,
			max: 1,
			maxPeriodStart: '2026-12-31',
			maxPeriodEnd: '2026-12-31'
		});
	});

	it('treats a single day as both current and a one-day maximum', () => {
		assert.deepEqual(calculateStreak(['2026-12-22'], '2026-12-22'), {
			current: 1,
			max: 1,
			maxPeriodStart: '2026-12-22',
			maxPeriodEnd: '2026-12-22'
		});
	});
});

describe('streak date formatting', () => {
	it('validates real calendar dates', () => {
		assert.equal(isValidDateKey('2026-12-22'), true);
		assert.equal(isValidDateKey('2026-02-29'), false);
		assert.equal(isValidDateKey('2026-13-01'), false);
		assert.equal(isValidDateKey('22.12.2026'), false);
	});

	it('formats single dates and inclusive periods for the Russian UI', () => {
		assert.equal(formatStreakDate('2026-03-05'), '05.03.2026');
		assert.equal(formatStreakDate('bad'), '—');
		assert.equal(formatStreakDate(null), '—');
		assert.equal(formatStreakPeriod('2026-03-05', '2026-03-05'), '05.03.2026');
		assert.equal(formatStreakPeriod('2026-03-05', '2026-03-12'), '05.03.2026 — 12.03.2026');
		assert.equal(formatStreakPeriod(null, null), '—');
	});
});
