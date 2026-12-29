import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	clampTimecodeSeconds,
	nudgeTimecodeSeconds,
	parseTimecodeSeconds
} from '$lib/shared/ui/timecode-input-utils';

describe('timecode-input-utils', () => {
	it('clamps and rounds seconds to the configured bounds', () => {
		assert.equal(clampTimecodeSeconds(12.6, 0, 86_400), 13);
		assert.equal(clampTimecodeSeconds(-5, 0, 100), 0);
		assert.equal(clampTimecodeSeconds(120, 0, 100), 100);
		assert.equal(clampTimecodeSeconds(30, 60, 100), 60);
	});

	it('parses raw timecodes and clamps them to the bounds', () => {
		assert.equal(parseTimecodeSeconds('1:30', 0, 86_400), 90);
		assert.equal(parseTimecodeSeconds(' 2:00:05 ', 0, 86_400), 7205);
		assert.equal(parseTimecodeSeconds('-1', 0, 100), null);
		assert.equal(parseTimecodeSeconds('nope', 0, 100), null);
		assert.equal(parseTimecodeSeconds('5:00', 0, 60), 60);
		assert.equal(parseTimecodeSeconds('', 0, 100), null);
	});

	it('nudges the value without leaving the bounds', () => {
		assert.equal(nudgeTimecodeSeconds(90, 10, 0, 100), 100);
		assert.equal(nudgeTimecodeSeconds(5, -10, 0, 100), 0);
		assert.equal(nudgeTimecodeSeconds(60, -10, 0, 100), 50);
	});
});
