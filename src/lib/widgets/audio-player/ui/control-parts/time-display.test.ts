import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeDisplayModel, formatPlayerTime } from './time-display';

const base = { currentTime: 65, duration: 3600, isLive: false };
const program = { ...base, programTime: 412, programDuration: 3600 };

describe('audio player time display helpers', () => {
	it('formats H:MM:SS with a clamped floored finite input', () => {
		assert.equal(formatPlayerTime(0), '0:00:00');
		assert.equal(formatPlayerTime(59), '0:00:59');
		assert.equal(formatPlayerTime(59.9), '0:00:59');
		assert.equal(formatPlayerTime(61), '0:01:01');
		assert.equal(formatPlayerTime(3600), '1:00:00');
		assert.equal(formatPlayerTime(3661), '1:01:01');
		assert.equal(formatPlayerTime(360000), '100:00:00');
		assert.equal(formatPlayerTime(-5), '0:00:00');
		assert.equal(formatPlayerTime(Number.NaN), '0:00:00');
		assert.equal(formatPlayerTime(Number.POSITIVE_INFINITY), '0:00:00');
	});

	it('derives the store time values without a program bar', () => {
		const model = buildTimeDisplayModel(base);
		assert.equal(model.value, '0:01:05');
		assert.equal(model.showLiveIcon, false);
		assert.equal(model.hasProgramTime, false);
		assert.equal(model.showingProgramTime, false);
		assert.equal(model.toggleable, false);
		assert.equal(model.toggleTitle, 'Показать время главы');
		assert.equal(model.toggleAriaLabel, undefined);

		assert.equal(buildTimeDisplayModel({ ...base, remaining: true }).value, '0:58:55');
		assert.equal(buildTimeDisplayModel({ ...base, hasToggle: true }).toggleable, false);
	});

	it('prefers the program clock until the user switches to chapter time', () => {
		const shown = buildTimeDisplayModel(program);
		assert.equal(shown.value, '0:06:52');
		assert.equal(shown.hasProgramTime, true);
		assert.equal(shown.showingProgramTime, true);
		assert.equal(shown.toggleAriaLabel, 'Время эфира 0:06:52 из 1:00:00. Показать время главы');
		assert.equal(shown.toggleable, false);

		const remainingModel = buildTimeDisplayModel({ ...program, remaining: true });
		assert.equal(remainingModel.value, '0:53:08');
		assert.equal(remainingModel.toggleAriaLabel, 'Осталось в эфире 0:53:08. Показать время главы');

		const chapter = buildTimeDisplayModel({
			...program,
			showChapterTime: true,
			hasToggle: true
		});
		assert.equal(chapter.value, '0:01:05');
		assert.equal(chapter.showingProgramTime, false);
		assert.equal(chapter.toggleable, true);
		assert.equal(chapter.toggleTitle, 'Показать общее время эфира');
		assert.equal(
			chapter.toggleAriaLabel,
			'Время главы 0:01:05 из 1:00:00. Показать общее время эфира'
		);

		const chapterRemaining = buildTimeDisplayModel({
			...program,
			showChapterTime: true,
			remaining: true,
			hasToggle: true
		});
		assert.equal(
			chapterRemaining.toggleAriaLabel,
			'Осталось в главе 0:58:55. Показать общее время эфира'
		);
		assert.equal(buildTimeDisplayModel({ ...program, hasToggle: true }).toggleable, true);
	});

	it('handles live streams and rejects incomplete program props', () => {
		const live = { currentTime: 30, duration: 0, isLive: true };
		const liveCurrent = buildTimeDisplayModel(live);
		assert.equal(liveCurrent.value, '0:00:30');
		assert.equal(liveCurrent.showLiveIcon, false);

		const liveRemaining = buildTimeDisplayModel({ ...live, remaining: true });
		assert.equal(liveRemaining.value, 'LIVE');
		assert.equal(liveRemaining.showLiveIcon, true);

		const liveProgram = buildTimeDisplayModel({ ...live, ...program });
		assert.equal(liveProgram.value, '0:06:52');
		assert.equal(liveProgram.showLiveIcon, false);

		const incomplete = buildTimeDisplayModel({ ...base, programTime: 10, programDuration: null });
		assert.equal(incomplete.hasProgramTime, false);
		assert.equal(incomplete.value, '0:01:05');
		const notFinite = buildTimeDisplayModel({
			...base,
			programTime: Number.NaN,
			programDuration: 10
		});
		assert.equal(notFinite.hasProgramTime, false);

		const zeroProgram = buildTimeDisplayModel({ ...base, programTime: 0, programDuration: 0 });
		assert.equal(zeroProgram.hasProgramTime, true);
		assert.equal(zeroProgram.value, '0:00:00');
	});
});
