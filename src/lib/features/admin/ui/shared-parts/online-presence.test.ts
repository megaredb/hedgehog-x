import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { onlineMetrics } from './online-presence';

describe('online presence metrics', () => {
	it('returns the three counters in card order with shared labels', () => {
		assert.deepEqual(onlineMetrics({ total: 12, registered: 5, listening: 3 }), [
			{ key: 'total', label: adminStrings.onlineTotalLabel, value: 12 },
			{ key: 'registered', label: adminStrings.onlineRegisteredLabel, value: 5 },
			{ key: 'listening', label: adminStrings.onlineListeningLabel, value: 3 }
		]);
	});

	it('passes zero and large values through unchanged', () => {
		assert.deepEqual(
			onlineMetrics({ total: 0, registered: 0, listening: 0 }).map((metric) => metric.value),
			[0, 0, 0]
		);
		assert.deepEqual(
			onlineMetrics({ total: 1200, registered: 700, listening: 42 }).map((metric) => metric.value),
			[1200, 700, 42]
		);
	});
});
