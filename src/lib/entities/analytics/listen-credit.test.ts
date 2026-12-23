import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	LISTEN_DAILY_CREDIT_FACTOR,
	LISTEN_DAILY_CREDIT_FALLBACK_SECONDS,
	LISTEN_DAILY_CREDIT_MAX_SECONDS,
	LISTEN_DAILY_CREDIT_MIN_SECONDS,
	computeDailyListenCreditCap,
	listenCreditScale,
	planListenCredit
} from '$lib/entities/analytics/listen-credit';

describe('listening credit policy', () => {
	it('caps a normal chapter at a small multiple of its duration', () => {
		assert.equal(computeDailyListenCreditCap(600), 600 * LISTEN_DAILY_CREDIT_FACTOR);
		assert.equal(computeDailyListenCreditCap(92.2), 185);
	});

	it('keeps a one-minute floor for very short chapters', () => {
		assert.equal(computeDailyListenCreditCap(5), LISTEN_DAILY_CREDIT_MIN_SECONDS);
	});

	it('falls back when duration is unknown and never exceeds a day', () => {
		assert.equal(computeDailyListenCreditCap(null), LISTEN_DAILY_CREDIT_FALLBACK_SECONDS);
		assert.equal(computeDailyListenCreditCap(undefined), LISTEN_DAILY_CREDIT_FALLBACK_SECONDS);
		assert.equal(computeDailyListenCreditCap(0), LISTEN_DAILY_CREDIT_FALLBACK_SECONDS);
		assert.equal(computeDailyListenCreditCap(-10), LISTEN_DAILY_CREDIT_FALLBACK_SECONDS);
		assert.equal(computeDailyListenCreditCap(Number.NaN), LISTEN_DAILY_CREDIT_FALLBACK_SECONDS);
		assert.equal(computeDailyListenCreditCap(1_000_000), LISTEN_DAILY_CREDIT_MAX_SECONDS);
	});

	it('credits only what is left of the daily budget', () => {
		assert.equal(planListenCredit(0, 300, 1200), 300);
		assert.equal(planListenCredit(1000, 300, 1200), 200);
		assert.equal(planListenCredit(1200, 300, 1200), 0);
		assert.equal(planListenCredit(1500, 300, 1200), 0);
		assert.equal(planListenCredit(0, 0, 1200), 0);
	});

	it('scales heatmap weights by the credited share of a chunk', () => {
		assert.equal(listenCreditScale(150, 300), 0.5);
		assert.equal(listenCreditScale(0, 300), 0);
		assert.equal(listenCreditScale(400, 300), 1);
		assert.equal(listenCreditScale(300, 0), 0);
	});
});
