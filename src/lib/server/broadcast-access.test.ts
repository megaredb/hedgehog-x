import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	canManageBroadcast,
	canPerformBroadcastHostAction,
	isBroadcastChatModerationAction
} from '$lib/server/broadcast-access';

const state = { hostUserId: 'host-1' };
const host = { id: 'host-1', role: 'user' };
const other = { id: 'user-2', role: 'user' };
const admin = { id: 'admin-1', role: 'admin' };
const author = { id: 'author-1', role: 'author' };

describe('broadcast host action permissions', () => {
	it('lets the host moderate chat without an active subscription', () => {
		for (const action of ['pin', 'purgeUser', 'mute', 'unmute']) {
			assert.equal(isBroadcastChatModerationAction(action), true);
			assert.equal(canPerformBroadcastHostAction(host, state, action, false), true);
			assert.equal(canPerformBroadcastHostAction(host, state, action, true), true);
		}
	});

	it('keeps stream controls gated by community hosting access', () => {
		for (const action of ['start', 'end', 'seek', 'illustration', 'chat', 'slowMode', 'unknown']) {
			assert.equal(isBroadcastChatModerationAction(action), false);
			assert.equal(canPerformBroadcastHostAction(host, state, action, false), false);
			assert.equal(canPerformBroadcastHostAction(host, state, action, true), true);
		}
	});

	it('allows admins/authors regardless of hosting access and rejects everyone else', () => {
		for (const action of ['start', 'mute', 'pin', 'purgeUser', 'unmute']) {
			assert.equal(canPerformBroadcastHostAction(admin, state, action, false), true);
			assert.equal(canPerformBroadcastHostAction(author, state, action, false), true);
			assert.equal(canPerformBroadcastHostAction(other, state, action, true), false);
			assert.equal(canPerformBroadcastHostAction(null, state, action, true), false);
		}
	});

	it('handles broadcasts without a host safely', () => {
		assert.equal(canManageBroadcast(host, { hostUserId: null }), false);
		assert.equal(canPerformBroadcastHostAction(host, { hostUserId: null }, 'mute', true), false);
		assert.equal(canPerformBroadcastHostAction(admin, { hostUserId: null }, 'mute', false), true);
	});
});
