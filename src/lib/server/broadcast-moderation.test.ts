import test from 'node:test';
import assert from 'node:assert/strict';
import {
	isMuteActive,
	isProtectedFromMute,
	normalizeSlowModeSeconds,
	slowModeRemainingSeconds
} from '$lib/broadcasts/domain';

test('normalizes chat slow-mode seconds to supported presets', () => {
	assert.equal(normalizeSlowModeSeconds(0), 0);
	assert.equal(normalizeSlowModeSeconds(5), 5);
	assert.equal(normalizeSlowModeSeconds(15), 15);
	assert.equal(normalizeSlowModeSeconds(30), 30);
	assert.equal(normalizeSlowModeSeconds(60), 60);
	assert.equal(normalizeSlowModeSeconds(12), 0);
	assert.equal(normalizeSlowModeSeconds('bad'), 0);
});

test('computes slow-mode remaining wait accurately', () => {
	const now = new Date('2026-12-12T12:00:10.000Z');
	assert.equal(slowModeRemainingSeconds(null, 15, now), 0);
	assert.equal(slowModeRemainingSeconds(new Date('2026-12-12T12:00:05.000Z'), 0, now), 0);
	assert.equal(slowModeRemainingSeconds(new Date('2026-12-12T12:00:06.200Z'), 15, now), 12);
	assert.equal(slowModeRemainingSeconds(new Date('2026-12-12T11:59:54.000Z'), 15, now), 0);
});

test('enforces timed and until-end broadcast mutes accurately', () => {
	const t1 = new Date('2026-12-12T12:00:00.000Z');
	const t2 = new Date('2026-12-12T12:10:00.000Z');
	assert.equal(isMuteActive({ expiresAt: new Date('2026-12-12T12:05:00.000Z') }, null, t1), true);
	assert.equal(isMuteActive({ expiresAt: new Date('2026-12-12T12:05:00.000Z') }, null, t2), false);

	// Until-end mute during live stream stops once stream ends
	const issuedDuringLive = new Date('2026-12-12T11:50:00.000Z');
	const endedAt = new Date('2026-12-12T12:05:00.000Z');
	assert.equal(isMuteActive({ expiresAt: null, createdAt: issuedDuringLive }, null, t1), true);
	assert.equal(isMuteActive({ expiresAt: null, createdAt: issuedDuringLive }, endedAt, t2), false);

	// Replay mute issued after end remains active until explicitly unmuted
	const issuedInReplay = new Date('2026-12-12T12:06:00.000Z');
	assert.equal(isMuteActive({ expiresAt: null, createdAt: issuedInReplay }, endedAt, t2), true);
});

test('protects broadcast host, admin, and author from mutes', () => {
	assert.equal(isProtectedFromMute('host-1', 'user', 'host-1'), true);
	assert.equal(isProtectedFromMute('u-2', 'admin', 'host-1'), true);
	assert.equal(isProtectedFromMute('u-3', 'author', 'host-1'), true);
	assert.equal(isProtectedFromMute('u-4', 'user', 'host-1'), false);
});

test('handles null/undefined roles and hostUserId safely in mute/purge protection', () => {
	assert.equal(isProtectedFromMute('host-1', undefined, 'host-1'), true);
	assert.equal(isProtectedFromMute('adm-1', 'admin', null), true);
	assert.equal(isProtectedFromMute('auth-1', 'author', null), true);
	assert.equal(isProtectedFromMute('u-4', null, 'host-1'), false);
	assert.equal(isProtectedFromMute('u-4', undefined, null), false);
});
