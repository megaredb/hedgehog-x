import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	canMoveToPrevMonth,
	clampPickerDate,
	isPickerDayDisabled,
	isPickerHourDisabled,
	isPickerMinuteDisabled,
	nextFutureDateTime,
	parsePickerDateString,
	resolveMinPickerDate
} from '$lib/shared/ui/date-time-picker-utils';

describe('date-time-picker-utils', () => {
	it('computes the earliest future slot at minute and day resolution', () => {
		const midMinute = new Date(2026, 11, 13, 15, 43, 19, 500).getTime();
		const nextMin = nextFutureDateTime(midMinute, 'datetime');
		assert.equal(nextMin.getFullYear(), 2026);
		assert.equal(nextMin.getMonth(), 11);
		assert.equal(nextMin.getDate(), 13);
		assert.equal(nextMin.getHours(), 15);
		assert.equal(nextMin.getMinutes(), 44);
		assert.equal(nextMin.getSeconds(), 0);

		// At 23:59:10 the next future minute rolls over to the next day.
		const endOfDay = new Date(2026, 11, 13, 23, 59, 10, 0).getTime();
		const rolled = nextFutureDateTime(endOfDay, 'datetime');
		assert.equal(rolled.getDate(), 14);
		assert.equal(rolled.getHours(), 0);
		assert.equal(rolled.getMinutes(), 0);

		const tomorrow = nextFutureDateTime(midMinute, 'date');
		assert.equal(tomorrow.getDate(), 14);
		assert.equal(tomorrow.getHours(), 0);
		assert.equal(tomorrow.getMinutes(), 0);
	});

	it('disables past days, hours, minutes, and previous months', () => {
		const nowMs = new Date(2026, 11, 13, 15, 43, 19, 0).getTime();
		const minDate = resolveMinPickerDate({ disallowPast: true, mode: 'datetime', nowMs });
		assert.ok(minDate);

		assert.equal(canMoveToPrevMonth(2026, 11, minDate), false);
		assert.equal(canMoveToPrevMonth(2027, 0, minDate), true);

		assert.equal(isPickerDayDisabled(new Date(2026, 11, 12), minDate, 'datetime'), true);
		assert.equal(isPickerDayDisabled(new Date(2026, 11, 13), minDate, 'datetime'), false);
		assert.equal(isPickerDayDisabled(new Date(2026, 11, 14), minDate, 'datetime'), false);

		const todayDraft = new Date(2026, 11, 13, 15, 44, 0, 0);
		assert.equal(isPickerHourDisabled(todayDraft, 14, minDate), true);
		assert.equal(isPickerHourDisabled(todayDraft, 15, minDate), false);
		assert.equal(isPickerHourDisabled(todayDraft, 16, minDate), false);

		assert.equal(isPickerMinuteDisabled(todayDraft, 43, minDate), true);
		assert.equal(isPickerMinuteDisabled(todayDraft, 44, minDate), false);

		const futureHourDraft = new Date(2026, 11, 13, 16, 0, 0, 0);
		assert.equal(isPickerMinuteDisabled(futureHourDraft, 0, minDate), false);

		const tomorrowDraft = new Date(2026, 11, 14, 0, 0, 0, 0);
		assert.equal(isPickerHourDisabled(tomorrowDraft, 0, minDate), false);
		assert.equal(isPickerMinuteDisabled(tomorrowDraft, 0, minDate), false);
	});

	it('disables today after 23:59:00 because no future minute remains today', () => {
		const nowMs = new Date(2026, 11, 13, 23, 59, 5, 0).getTime();
		const minDate = resolveMinPickerDate({ disallowPast: true, mode: 'datetime', nowMs });
		assert.equal(isPickerDayDisabled(new Date(2026, 11, 13), minDate, 'datetime'), true);
		assert.equal(isPickerDayDisabled(new Date(2026, 11, 14), minDate, 'datetime'), false);
	});

	it('clamps past candidates up to minDate while keeping future candidates intact', () => {
		const minDate = new Date(2026, 11, 13, 15, 44, 0, 0);
		const past = new Date(2026, 11, 13, 10, 15, 42, 0);
		assert.equal(clampPickerDate(past, minDate, 'datetime').getTime(), minDate.getTime());

		const future = new Date(2026, 11, 13, 18, 30, 20, 0);
		const clampedFuture = clampPickerDate(future, minDate, 'datetime');
		assert.equal(clampedFuture.getHours(), 18);
		assert.equal(clampedFuture.getMinutes(), 30);
		assert.equal(clampedFuture.getSeconds(), 0);
	});

	it('parses valid local picker strings and rejects impossible dates', () => {
		const valid = parsePickerDateString('2026-12-13T15:44');
		assert.ok(valid);
		assert.equal(valid.getFullYear(), 2026);
		assert.equal(valid.getMonth(), 11);
		assert.equal(valid.getDate(), 13);
		assert.equal(valid.getHours(), 15);
		assert.equal(valid.getMinutes(), 44);

		assert.equal(parsePickerDateString('2026-02-30T12:00'), null);
		assert.equal(parsePickerDateString('bad'), null);
	});
});
