import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	clampMomentEditedSeconds,
	momentPreviewCaptureSeconds,
	momentPreviewStart,
	momentStatusTabs,
	momentTimecodeMax,
	nextTimecodeAccess,
	timecodeAccessLabel
} from './moments';

describe('moment status tabs', () => {
	it('shows the pending count and keeps the other tabs uncounted', () => {
		const tabs = momentStatusTabs(3);
		assert.deepEqual(
			tabs.map((tab) => tab.value),
			['pending', 'approved', 'rejected']
		);
		assert.deepEqual(
			tabs.map((tab) => tab.label),
			['На проверке', 'Одобренные', 'Отклонённые']
		);
		assert.equal(tabs[0].count, 3);
		assert.equal(tabs[1].count, null);
		assert.equal(tabs[2].count, null);
		assert.equal(momentStatusTabs(0)[0].count, 0);
	});
});

describe('moment preview timecode helpers', () => {
	it('starts the preview five seconds before the timestamp, never below zero', () => {
		assert.equal(momentPreviewStart(0), 0);
		assert.equal(momentPreviewStart(3), 0);
		assert.equal(momentPreviewStart(10), 5);
		assert.equal(momentPreviewStart(125.7), 120.7);
	});

	it('rounds edited seconds and clamps them at zero', () => {
		assert.equal(clampMomentEditedSeconds(-5), 0);
		assert.equal(clampMomentEditedSeconds(12.4), 12);
		assert.equal(clampMomentEditedSeconds(12.6), 13);
	});

	it('captures a finite player time as whole seconds', () => {
		assert.equal(momentPreviewCaptureSeconds(12.9), 12);
		assert.equal(momentPreviewCaptureSeconds(-3), 0);
		assert.equal(momentPreviewCaptureSeconds(0), 0);
		assert.equal(momentPreviewCaptureSeconds(Number.NaN), null);
		assert.equal(momentPreviewCaptureSeconds(Infinity), null);
	});

	it('uses the chapter duration for the timecode input, with a 24h fallback', () => {
		assert.equal(momentTimecodeMax(100), 100);
		assert.equal(momentTimecodeMax(10.2), 11);
		assert.equal(momentTimecodeMax(1), 1);
		assert.equal(momentTimecodeMax(null), 86_400);
		assert.equal(momentTimecodeMax(0), 86_400);
		assert.equal(momentTimecodeMax(undefined), 86_400);
	});
});

describe('moment timecode access actions', () => {
	it('toggles the same list off and the other list on', () => {
		assert.equal(nextTimecodeAccess('default', 'whitelist'), 'whitelist');
		assert.equal(nextTimecodeAccess('whitelist', 'whitelist'), 'default');
		assert.equal(nextTimecodeAccess('blacklist', 'whitelist'), 'whitelist');
		assert.equal(nextTimecodeAccess('default', 'blacklist'), 'blacklist');
		assert.equal(nextTimecodeAccess('blacklist', 'blacklist'), 'default');
		assert.equal(nextTimecodeAccess('whitelist', 'blacklist'), 'blacklist');
	});

	it('labels the whitelist and blacklist buttons for the current access', () => {
		assert.equal(timecodeAccessLabel('default', 'whitelist'), 'В белый список');
		assert.equal(timecodeAccessLabel('whitelist', 'whitelist'), 'Убрать из WL');
		assert.equal(timecodeAccessLabel('blacklist', 'whitelist'), 'В белый список');
		assert.equal(timecodeAccessLabel('default', 'blacklist'), 'В чёрный список');
		assert.equal(timecodeAccessLabel('blacklist', 'blacklist'), 'Разблокировать');
		assert.equal(timecodeAccessLabel('whitelist', 'blacklist'), 'В чёрный список');
	});
});
