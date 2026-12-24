import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import { formatMuteUntil } from './info-panel-format';

describe('formatMuteUntil', () => {
	it('uses the end-of-broadcast label for a permanent mute', () => {
		assert.equal(formatMuteUntil(null), strings.broadcasts.muteUntilEndOfBroadcast);
	});

	it('falls back for an invalid date', () => {
		assert.equal(formatMuteUntil('not-a-date'), strings.broadcasts.muteTempFallback);
	});

	it('shows the local hh:mm time for a timed mute', () => {
		const date = new Date(2026, 0, 1, 19, 30);
		assert.equal(formatMuteUntil(date.toISOString()), strings.broadcasts.muteUntilTime('19:30'));
	});
});
