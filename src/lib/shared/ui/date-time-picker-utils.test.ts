import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	PICKER_HOURS,
	PICKER_MINUTES,
	buildPickerMonthDays,
	canMoveToPrevMonth,
	clampPickerDate,
	formatPickerDateDisplay,
	formatPickerDateValue,
	isPickerDayDisabled,
	isPickerDraftBeforeMin,
	isPickerHourDisabled,
	isPickerMinuteDisabled,
	isSamePickerDay,
	nextFutureDateTime,
	parsePickerDateString,
	parsePickerTimeString,
	resolveMinPickerDate,
	shiftPickerMonth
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

	it('date mode disables only days before today, allowing today itself', () => {
		const nowMs = new Date(2026, 11, 13, 15, 43, 19, 0).getTime();
		const minDate = resolveMinPickerDate({ disallowPast: true, mode: 'date', nowMs });
		assert.equal(minDate?.getTime(), new Date(2026, 11, 13).getTime());
		assert.equal(isPickerDayDisabled(new Date(2026, 11, 12), minDate, 'date'), true);
		assert.equal(isPickerDayDisabled(new Date(2026, 11, 13), minDate, 'date'), false);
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

	it('formats picker values and display labels in all modes', () => {
		const date = new Date(2026, 0, 5, 7, 8, 59);
		assert.equal(formatPickerDateValue(date, 'date'), '2026-01-05');
		assert.equal(formatPickerDateValue(date, 'datetime'), '2026-01-05T07:08');
		assert.equal(formatPickerDateValue(date, 'time'), '07:08');
		assert.equal(formatPickerDateDisplay(date, 'date'), '05.01.2026');
		assert.equal(formatPickerDateDisplay(date, 'datetime'), '05.01.2026, 07:08');
		assert.equal(formatPickerDateDisplay(date, 'time'), '07:08');
	});

	it('parses valid HH:mm time values and rejects impossible times', () => {
		const valid = parsePickerTimeString('07:08');
		assert.ok(valid);
		assert.equal(valid.getHours(), 7);
		assert.equal(valid.getMinutes(), 8);
		assert.equal(valid.getSeconds(), 0);
		assert.equal(parsePickerTimeString('24:00'), null);
		assert.equal(parsePickerTimeString('7:08'), null);
		assert.equal(parsePickerTimeString('bad'), null);
	});

	it('does not apply the past bound to time-of-day values', () => {
		const nowMs = new Date(2026, 11, 13, 15, 43, 19, 0).getTime();
		assert.equal(resolveMinPickerDate({ disallowPast: true, mode: 'time', nowMs }), null);
	});

	it('builds a Monday-first day grid and pads it to full weeks', () => {
		// December 2026 starts on Tuesday → one leading blank, 31 days, 35 cells total.
		const december = buildPickerMonthDays(2026, 11);
		assert.equal(december.length, 35);
		assert.equal(december[0], null);
		assert.equal(december[1]?.day, 1);
		assert.equal(december[1]?.date.getDay(), 2);
		assert.equal(december.filter(Boolean).length, 31);

		// Leap and common February plus a month that starts on Monday (no leading blank).
		assert.equal(buildPickerMonthDays(2024, 1).filter(Boolean).length, 29);
		assert.equal(buildPickerMonthDays(2026, 1).filter(Boolean).length, 28);
		const june = buildPickerMonthDays(2026, 5);
		assert.equal(june[0]?.day, 1);
		assert.equal(june.length, 35);
	});

	it('shifts the month cursor across year boundaries', () => {
		assert.deepEqual(shiftPickerMonth(2026, 11, 1), { year: 2027, month: 0 });
		assert.deepEqual(shiftPickerMonth(2026, 0, -1), { year: 2025, month: 11 });
		assert.deepEqual(shiftPickerMonth(2026, 5, 0), { year: 2026, month: 5 });
	});

	it('compares calendar days and flags drafts below the minimum', () => {
		assert.equal(isSamePickerDay(new Date(2026, 11, 13, 1), new Date(2026, 11, 13, 23)), true);
		assert.equal(isSamePickerDay(new Date(2026, 11, 13), new Date(2026, 11, 14)), false);
		assert.equal(isSamePickerDay(new Date(2026, 11, 13), new Date(2027, 11, 13)), false);

		const minDate = new Date(2026, 11, 13, 15, 44);
		assert.equal(isPickerDraftBeforeMin(new Date(2026, 11, 13, 15, 43), minDate, 'datetime'), true);
		assert.equal(
			isPickerDraftBeforeMin(new Date(2026, 11, 13, 15, 44), minDate, 'datetime'),
			false
		);
		// Date mode normalizes the draft to midnight and compares with the normalized min.
		const dateMin = new Date(2026, 11, 13);
		assert.equal(isPickerDraftBeforeMin(new Date(2026, 11, 13, 0, 1), dateMin, 'date'), false);
		assert.equal(isPickerDraftBeforeMin(new Date(2026, 11, 12, 23, 59), dateMin, 'date'), true);
		assert.equal(isPickerDraftBeforeMin(new Date(2026, 11, 12), null, 'datetime'), false);
	});

	it('exposes complete hour and minute option ranges', () => {
		assert.equal(PICKER_HOURS.length, 24);
		assert.equal(PICKER_HOURS[0], 0);
		assert.equal(PICKER_HOURS[23], 23);
		assert.equal(PICKER_MINUTES.length, 60);
		assert.equal(PICKER_MINUTES[0], 0);
		assert.equal(PICKER_MINUTES[59], 59);
	});
});
