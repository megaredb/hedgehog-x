import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatRelativeTime } from './time';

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
