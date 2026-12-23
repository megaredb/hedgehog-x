import test from 'node:test';
import assert from 'node:assert/strict';
import {
	isMuteActive,
	isProtectedFromMute,
	normalizeSlowModeSeconds,
	slowModeRemainingSeconds,
	validateChatBodyForHosts
} from '$lib/entities/chat/domain';
import {
	broadcastChatCapabilities,
	canModerateBroadcastChat,
	isBroadcastChatReadOnly,
	isBroadcastChatWriteAction
} from '$lib/entities/broadcast/chat-capabilities';
import type { BroadcastState } from '$lib/entities/broadcast/domain';
import { assertBroadcastChatWritable } from '$lib/server/broadcast-chat-policy';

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

	// Legacy until-unmuted record issued after end stays active until explicitly unmuted.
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

test('published replay chat is read-only for every role and has no moderation capability', () => {
	assert.equal(isBroadcastChatReadOnly('published'), true);
	assert.equal(isBroadcastChatReadOnly('live'), false);
	assert.equal(isBroadcastChatReadOnly('scheduled'), false);
	assert.equal(isBroadcastChatReadOnly('ended'), false);

	assert.equal(canModerateBroadcastChat('published', true), false);
	assert.equal(canModerateBroadcastChat('live', true), true);
	assert.equal(canModerateBroadcastChat('scheduled', true), true);
	assert.equal(canModerateBroadcastChat('live', false), false);

	assert.deepEqual(
		broadcastChatCapabilities({ kind: 'published', chatOpen: true, muted: false, canManage: true }),
		{ readOnly: true, canRead: true, canInteract: false, canModerate: false }
	);
	assert.deepEqual(
		broadcastChatCapabilities({ kind: 'live', chatOpen: true, muted: false, canManage: true }),
		{ readOnly: false, canRead: true, canInteract: true, canModerate: true }
	);
	assert.deepEqual(
		broadcastChatCapabilities({ kind: 'live', chatOpen: true, muted: true, canManage: true }),
		{ readOnly: false, canRead: true, canInteract: false, canModerate: true }
	);
	assert.deepEqual(
		broadcastChatCapabilities({ kind: 'live', chatOpen: true, muted: false, canManage: false }),
		{ readOnly: false, canRead: true, canInteract: true, canModerate: false }
	);
});

test('classifies every chat-writing host action as replay-blocked', () => {
	for (const action of ['chat', 'slowMode', 'pin', 'purgeUser', 'mute', 'unmute']) {
		assert.equal(isBroadcastChatWriteAction(action), true, action);
	}
	for (const action of ['start', 'end', 'seek', 'switchItem', 'illustration', 'setPlaybackRate']) {
		assert.equal(isBroadcastChatWriteAction(action), false, action);
	}
});

test('assertBroadcastChatWritable rejects published state and keeps live state writable', () => {
	const now = new Date('2026-12-12T12:00:00.000Z');
	const published = {
		publishedAt: new Date('2026-12-12T11:59:00.000Z'),
		endedAt: new Date('2026-12-12T11:59:00.000Z'),
		saveRecording: true
	} as BroadcastState;
	assert.throws(
		() => assertBroadcastChatWritable(published, now),
		(error: unknown) =>
			typeof error === 'object' &&
			error !== null &&
			'status' in error &&
			(error as { status?: number }).status === 409
	);

	const live = {
		publishedAt: null,
		endedAt: null,
		startedAt: new Date('2026-12-12T11:00:00.000Z'),
		hostUserId: 'host-1'
	} as BroadcastState;
	assert.doesNotThrow(() => assertBroadcastChatWritable(live, now));
});

test('generic chat domain validates text and links with a caller-supplied allowlist', () => {
	const hosts = ['t.me', 'hedgehog-inc.one'];
	assert.deepEqual(validateChatBodyForHosts('  Привет  ', hosts), {
		text: 'Привет',
		error: null
	});
	assert.equal(validateChatBodyForHosts('', hosts).error, 'empty');
	assert.equal(validateChatBodyForHosts('x'.repeat(501), hosts).error, 'too_long');
	assert.equal(validateChatBodyForHosts('https://evil.example/', hosts).error, 'invalid_link');
	assert.equal(validateChatBodyForHosts('https://t.me.evil.example/', hosts).error, 'invalid_link');
	assert.equal(validateChatBodyForHosts('https://t.me/hedgehog', hosts).error, null);
});
