import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_SUBSCRIPTION_PRICE,
	NEW_USER_GRANT_MAX_DAYS,
	NEW_USER_GRANT_MIN_DAYS,
	initialPriceInput,
	isPriceSubmittable,
	priceScopeOptions
} from './subscriptions';

describe('subscription price form helpers', () => {
	it('falls back to the default price only for an unset price', () => {
		assert.equal(DEFAULT_SUBSCRIPTION_PRICE, 7);
		assert.equal(initialPriceInput(0), 7);
		assert.equal(initialPriceInput(12), 12);
		assert.equal(initialPriceInput(7), 7);
	});

	it('allows only finite prices of at least one rouble', () => {
		assert.equal(isPriceSubmittable(1), true);
		assert.equal(isPriceSubmittable(7), true);
		assert.equal(isPriceSubmittable(100_000), true);
		assert.equal(isPriceSubmittable(0), false);
		assert.equal(isPriceSubmittable(-3), false);
		assert.equal(isPriceSubmittable(null), false);
		assert.equal(isPriceSubmittable(undefined), false);
		assert.equal(isPriceSubmittable(Number.NaN), false);
		assert.equal(isPriceSubmittable(Infinity), false);
	});

	it('offers the two price scopes with the passed labels', () => {
		const options = priceScopeOptions('Только для новых', 'Для всех активных ручных подписок');
		assert.deepEqual(options, [
			{ value: 'new', label: 'Только для новых' },
			{ value: 'all', label: 'Для всех активных ручных подписок' }
		]);
	});

	it('keeps the new-user grant day limits used by the number input', () => {
		assert.equal(NEW_USER_GRANT_MIN_DAYS, 1);
		assert.equal(NEW_USER_GRANT_MAX_DAYS, 36_500);
	});
});
