import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findChangedValue } from '$lib/shared/ui/overlay/value-change';

describe('value-change', () => {
	describe('findChangedValue', () => {
		it('returns null when the snapshot is unchanged', () => {
			assert.equal(findChangedValue([10, 20], [10, 20]), null);
			assert.equal(findChangedValue([], []), null);
		});

		it('returns the first changed value by position', () => {
			assert.equal(findChangedValue([10, 20], [11, 20]), 11);
			assert.equal(findChangedValue(['a', 'b'], ['a', 'c']), 'c');
			assert.equal(findChangedValue([1, 2, 3], [9, 8, 3]), 9);
		});

		it('detects an appended value', () => {
			assert.equal(findChangedValue([1, 2], [1, 2, 3]), 3);
			assert.equal(findChangedValue([], ['new']), 'new');
		});

		it('ignores a removed trailing value', () => {
			assert.equal(findChangedValue([1, 2, 3], [1, 2]), null);
			assert.equal(findChangedValue([1, 2, 3], [1, 9]), 9);
		});

		it('compares numbers and strings by value', () => {
			assert.equal(findChangedValue([1], ['1']), '1');
			assert.equal(findChangedValue(['5'], [5]), 5);
		});
	});
});
