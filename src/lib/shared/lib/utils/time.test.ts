import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	formatDuration,
	formatMoscowDateLong,
	formatMoscowDateTime,
	formatRelativeTime,
	parseTimecode
} from '$lib/shared/lib/utils/time';

describe('Moscow display formatters', () => {
	it('formats dates and datetimes in Europe/Moscow', () => {
		assert.equal(formatMoscowDateLong('2026-12-23T19:39:00Z'), '23 декабря 2026');
		assert.equal(formatMoscowDateTime('2026-12-23T19:39:00Z'), '23.12.2026, 22:39');
	});

	it('accepts numeric timestamps and renders a dash for missing or invalid input', () => {
		assert.equal(formatMoscowDateTime(Date.UTC(2026, 11, 23, 19, 39)), '23.12.2026, 22:39');
		assert.equal(formatMoscowDateLong(null), '—');
		assert.equal(formatMoscowDateLong('invalid'), '—');
		assert.equal(formatMoscowDateTime(undefined), '—');
		assert.equal(formatMoscowDateTime('invalid'), '—');
	});
});

describe('formatRelativeTime', () => {
	const now = new Date('2026-12-16T12:00:00Z');

	it('formats recent seconds, minutes, hours and days in Russian', () => {
		assert.equal(formatRelativeTime(new Date('2026-12-16T11:59:30Z'), now), 'только что');
		assert.equal(formatRelativeTime(new Date('2026-12-16T11:55:00Z'), now), '5 мин назад');
		assert.equal(formatRelativeTime(new Date('2026-12-16T09:00:00Z'), now), '3 ч назад');
		assert.equal(formatRelativeTime(new Date('2026-12-14T12:00:00Z'), now), '2 дн назад');
	});

	it('formats dates older than a week and handles invalid inputs', () => {
		assert.equal(formatRelativeTime(new Date('2026-12-01T12:00:00Z'), now), '01.12');
		assert.equal(formatRelativeTime(new Date('2025-12-01T12:00:00Z'), now), '01.12.2025');
		assert.equal(formatRelativeTime('invalid', now), '—');
	});
});

describe('formatDuration and parseTimecode', () => {
	it('formats and parses hours, minutes and seconds cleanly', () => {
		assert.equal(formatDuration(3930), '1:05:30');
		assert.equal(formatDuration(5400), '1:30:00');
		assert.equal(formatDuration(330), '5:30');
		assert.equal(parseTimecode('1:05:30'), 3930);
		assert.equal(parseTimecode('2:00:05'), 7205);
		assert.equal(parseTimecode('5:30'), 330);
		assert.equal(parseTimecode('90:00'), 5400);
		assert.equal(parseTimecode('45'), 45);
	});

	it('rejects incomplete or invalid timecodes', () => {
		assert.equal(parseTimecode(''), null);
		assert.equal(parseTimecode('1:05:'), null);
		assert.equal(parseTimecode('-5'), null);
		assert.equal(parseTimecode('1:2:3:4'), null);
		assert.equal(parseTimecode('abc'), null);
	});
});
