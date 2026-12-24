import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	SLEEP_TIMER_PRESETS,
	SLEEP_TIMER_QUICK_PRESETS,
	formatSleepRemaining,
	isSleepTimerActive,
	sleepDurationShortLabel,
	sleepTimerActiveLabel,
	sleepTimerSubmitLabel,
	sleepTimerTooltip
} from './sleep-timer';

const inactive = { endsAt: null, endOnTrack: false, remainingSec: 0 };

describe('audio player sleep timer helpers', () => {
	it('keeps the wheel presets and quick presets in their original order', () => {
		assert.deepEqual(
			SLEEP_TIMER_PRESETS.map((preset) => preset.value),
			[5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 'end_of_track']
		);
		assert.equal(SLEEP_TIMER_PRESETS[0].label, '5 минут');
		assert.equal(SLEEP_TIMER_PRESETS[10].label, 'В конце главы');
		assert.deepEqual(SLEEP_TIMER_QUICK_PRESETS, [15, 30, 60, 'end_of_track']);
	});

	it('formats remaining time as mm:ss or h:mm:ss', () => {
		assert.equal(formatSleepRemaining(0), '00:00');
		assert.equal(formatSleepRemaining(59), '00:59');
		assert.equal(formatSleepRemaining(60), '01:00');
		assert.equal(formatSleepRemaining(3599), '59:59');
		assert.equal(formatSleepRemaining(3600), '1:00:00');
		assert.equal(formatSleepRemaining(5400), '1:30:00');
		assert.equal(formatSleepRemaining(90000), '25:00:00');
	});

	it('renders short preset labels', () => {
		assert.equal(sleepDurationShortLabel(15), '15 мин');
		assert.equal(sleepDurationShortLabel('end_of_track'), 'В конце главы');
	});

	it('derives the active state, label and tooltip', () => {
		assert.equal(isSleepTimerActive(inactive), false);
		assert.equal(sleepTimerActiveLabel(inactive), null);
		assert.equal(sleepTimerTooltip(inactive), 'Таймер сна');

		const byClock = { endsAt: 1700000000000, endOnTrack: false, remainingSec: 65 };
		assert.equal(isSleepTimerActive(byClock), true);
		assert.equal(sleepTimerActiveLabel(byClock), '01:05');
		assert.equal(sleepTimerTooltip(byClock), 'Таймер сна: 01:05');

		const endOfTrack = { endsAt: null, endOnTrack: true, remainingSec: 0 };
		assert.equal(isSleepTimerActive(endOfTrack), true);
		assert.equal(sleepTimerActiveLabel(endOfTrack), 'До конца главы');
		assert.equal(sleepTimerTooltip(endOfTrack), 'Таймер сна: До конца главы');

		const both = { endsAt: 1700000000000, endOnTrack: true, remainingSec: 65 };
		assert.equal(sleepTimerActiveLabel(both), 'До конца главы');
	});

	it('chooses the submit label for an active timer', () => {
		assert.equal(sleepTimerSubmitLabel(false), 'Запустить');
		assert.equal(sleepTimerSubmitLabel(true), 'Обновить таймер');
	});
});
