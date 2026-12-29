import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canUserSubmitTimecodes, normalizeTimecodeAccess } from '$lib/entities/moment/access';

describe('timecode submission access control', () => {
	const enabledAll = {
		timecodeSubmissionsEnabled: true,
		timecodeSubmissionsAccessMode: 'all' as const
	};
	const enabledWhitelist = {
		timecodeSubmissionsEnabled: true,
		timecodeSubmissionsAccessMode: 'whitelist' as const
	};
	const disabled = {
		timecodeSubmissionsEnabled: false,
		timecodeSubmissionsAccessMode: 'all' as const
	};

	it('rejects guests and when feature toggle is off', () => {
		assert.equal(canUserSubmitTimecodes(null, enabledAll), false);
		assert.equal(canUserSubmitTimecodes({ id: 'u1', role: 'admin' }, disabled), false);
	});

	it('respects blacklist, whitelist, and blocked subscription status', () => {
		assert.equal(
			canUserSubmitTimecodes({ id: 'u1', role: 'user', timecodeAccess: 'blacklist' }, enabledAll),
			false
		);
		assert.equal(
			canUserSubmitTimecodes({ id: 'u1', role: 'user', timecodeAccess: 'default' }, enabledAll),
			true
		);
		assert.equal(
			canUserSubmitTimecodes(
				{ id: 'u1', role: 'user', timecodeAccess: 'default' },
				enabledWhitelist
			),
			false
		);
		assert.equal(
			canUserSubmitTimecodes(
				{ id: 'u1', role: 'user', timecodeAccess: 'whitelist' },
				enabledWhitelist
			),
			true
		);
		assert.equal(
			canUserSubmitTimecodes(
				{ id: 'u1', role: 'admin', timecodeAccess: 'default' },
				enabledWhitelist
			),
			true
		);
		assert.equal(
			canUserSubmitTimecodes({ id: 'u1', role: 'user', timecodeAccess: 'whitelist' }, enabledAll, {
				isSubscriptionBlocked: true
			}),
			false
		);
	});

	it('normalizes unknown timecodeAccess values to default', () => {
		assert.equal(normalizeTimecodeAccess('whitelist'), 'whitelist');
		assert.equal(normalizeTimecodeAccess('blacklist'), 'blacklist');
		assert.equal(normalizeTimecodeAccess('something'), 'default');
		assert.equal(normalizeTimecodeAccess(null), 'default');
	});
});
