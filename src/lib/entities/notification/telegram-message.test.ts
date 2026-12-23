import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	telegramDeleteRetryDelayMs,
	telegramMessageIdFromResult
} from '$lib/entities/notification/telegram-message';

describe('Telegram message delete helpers', () => {
	it('extracts only a positive safe integer message_id', () => {
		assert.equal(telegramMessageIdFromResult({ message_id: 42 }), 42);
		assert.equal(telegramMessageIdFromResult({ message_id: 0 }), null);
		assert.equal(telegramMessageIdFromResult({ message_id: -1 }), null);
		assert.equal(telegramMessageIdFromResult({ message_id: 1.5 }), null);
		assert.equal(telegramMessageIdFromResult({ message_id: '42' }), null);
		assert.equal(telegramMessageIdFromResult(null), null);
		assert.equal(telegramMessageIdFromResult([]), null);
	});

	it('treats missing/too old/blocked messages as terminal', () => {
		for (const status of [400, 401, 403, 404]) {
			assert.equal(
				telegramDeleteRetryDelayMs({ status, retryAfterSeconds: null, failedAttempts: 1 }),
				null
			);
		}
	});

	it('retries rate limits after retry_after and network errors once', () => {
		assert.equal(
			telegramDeleteRetryDelayMs({ status: 429, retryAfterSeconds: 7, failedAttempts: 1 }),
			7000
		);
		assert.equal(
			telegramDeleteRetryDelayMs({ status: 429, retryAfterSeconds: null, failedAttempts: 1 }),
			5000
		);
		assert.equal(
			telegramDeleteRetryDelayMs({ status: 0, retryAfterSeconds: null, failedAttempts: 1 }),
			500
		);
		assert.equal(
			telegramDeleteRetryDelayMs({ status: 503, retryAfterSeconds: null, failedAttempts: 1 }),
			500
		);
		assert.equal(
			telegramDeleteRetryDelayMs({ status: 500, retryAfterSeconds: null, failedAttempts: 2 }),
			null
		);
	});
});
