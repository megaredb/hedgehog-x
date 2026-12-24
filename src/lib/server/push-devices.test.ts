import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { countPushDevices } from '$lib/server/push';

describe('countPushDevices', () => {
	it('groups subscriptions by deviceKey, then legacy user-agent, then endpoint', () => {
		const rows = [
			{ endpoint: 'https://a.test/1', userAgent: 'UA-1', deviceKey: 'device-one' },
			{ endpoint: 'https://a.test/2', userAgent: 'UA-1', deviceKey: 'device-one' },
			{ endpoint: 'https://a.test/3', userAgent: 'UA-2', deviceKey: null },
			{ endpoint: 'https://a.test/4', userAgent: 'UA-2', deviceKey: null },
			{ endpoint: 'https://a.test/5', userAgent: null, deviceKey: null },
			{ endpoint: 'https://a.test/6', userAgent: null, deviceKey: null }
		];
		assert.equal(countPushDevices(rows), 4);
	});

	it('returns zero for an empty account', () => {
		assert.equal(countPushDevices([]), 0);
	});
});
