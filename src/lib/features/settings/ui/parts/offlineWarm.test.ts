import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import {
	offlineWarmActions,
	offlineWarmPercent,
	offlineWarmStatusText,
	type OfflineWarmState
} from './offlineWarm';

function makeWarm(overrides: Partial<OfflineWarmState> = {}): OfflineWarmState {
	return {
		status: 'idle',
		paused: false,
		completed: 0,
		total: 0,
		bytesDone: 0,
		bytesTotal: 0,
		etaSeconds: 0,
		...overrides
	};
}

describe('offlineWarm helpers', () => {
	it('maps the warm state to the existing status strings', () => {
		assert.equal(offlineWarmStatusText(makeWarm(), 'Страница'), strings.settings.pwaWarmIdle);
		assert.equal(
			offlineWarmStatusText(makeWarm({ status: 'preparing' }), 'Страница'),
			strings.settings.pwaWarmPreparing
		);
		assert.equal(
			offlineWarmStatusText(makeWarm({ status: 'running' }), 'Глава 1'),
			strings.settings.pwaWarmRunning('Глава 1')
		);
		assert.equal(
			offlineWarmStatusText(makeWarm({ status: 'running', paused: true }), 'Глава 1'),
			strings.settings.pwaWarmPaused
		);
		assert.equal(
			offlineWarmStatusText(makeWarm({ status: 'done', paused: true }), 'Глава 1'),
			strings.settings.pwaWarmDone
		);
	});

	it('prefers byte progress, falls back to task counts and caps at 100', () => {
		assert.equal(
			offlineWarmPercent(makeWarm({ bytesDone: 50, bytesTotal: 200, completed: 1, total: 2 })),
			25
		);
		assert.equal(offlineWarmPercent(makeWarm({ completed: 1, total: 4 })), 25);
		assert.equal(offlineWarmPercent(makeWarm({ bytesDone: 5, bytesTotal: 1 })), 100);
		assert.equal(offlineWarmPercent(makeWarm()), 0);
	});

	it('decides which warm controls are visible', () => {
		assert.deepEqual(offlineWarmActions(makeWarm({ status: 'running' }), true, true), {
			showPauseResume: true,
			showManualWarm: false,
			manualWarmDisabled: true
		});
		assert.deepEqual(offlineWarmActions(makeWarm({ status: 'paused', paused: true }), true, true), {
			showPauseResume: true,
			showManualWarm: false,
			manualWarmDisabled: false
		});
		assert.deepEqual(offlineWarmActions(makeWarm({ status: 'done' }), true, true), {
			showPauseResume: false,
			showManualWarm: true,
			manualWarmDisabled: false
		});
		assert.deepEqual(offlineWarmActions(makeWarm(), false, false), {
			showPauseResume: false,
			showManualWarm: false,
			manualWarmDisabled: false
		});
	});
});
