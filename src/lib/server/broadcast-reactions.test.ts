import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CHAT_RATE_LIMIT, CHAT_RATE_WINDOW_MS } from '$lib/entities/chat/domain';
import { allowReactionMutation, resolveReactionToggle } from '$lib/server/broadcast-reactions';

describe('broadcast chat reactions', () => {
	it('toggles one reaction per user/message idempotently', () => {
		assert.equal(resolveReactionToggle([], '❤️'), '❤️');
		assert.equal(resolveReactionToggle(['❤️'], '❤️'), null);
		assert.equal(resolveReactionToggle(['❤️'], '🔥'), '🔥');
		// Legacy rows could hold several emojis for one user; the toggle must
		// collapse them to the requested emoji rather than deleting everything.
		assert.equal(resolveReactionToggle(['❤️', '🔥'], '❤️'), '❤️');
		assert.equal(resolveReactionToggle(['🔥', '❤️'], '🔥'), '🔥');
	});

	it('rate limits toggles per broadcast+user with the chat budget and window', () => {
		const base = 2_000_000_000_000;
		const broadcastId = `rate-broadcast-${base}`;
		for (let index = 0; index < CHAT_RATE_LIMIT; index += 1) {
			assert.equal(
				allowReactionMutation(broadcastId, 'user-1', base + index),
				true,
				`reaction ${index + 1} is allowed`
			);
		}
		assert.equal(
			allowReactionMutation(broadcastId, 'user-1', base + CHAT_RATE_LIMIT + 10),
			false,
			'the next toggle inside the window is rejected'
		);
		assert.equal(
			allowReactionMutation(broadcastId, 'user-2', base + CHAT_RATE_LIMIT + 10),
			true,
			'the budget is per user'
		);
		assert.equal(
			allowReactionMutation(`${broadcastId}-other`, 'user-1', base + CHAT_RATE_LIMIT + 10),
			true,
			'the budget is per broadcast'
		);
		assert.equal(
			allowReactionMutation(broadcastId, 'user-1', base + CHAT_RATE_WINDOW_MS),
			true,
			'the window is CHAT_RATE_WINDOW_MS'
		);
	});
});
