import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	donationWord,
	medalAccent,
	podiumOrderClass,
	podiumPedestalClass,
	splitDonors
} from './donorsView';

describe('donationWord', () => {
	it('uses Russian plural forms for donation counts', () => {
		assert.equal(donationWord(1), 'донат');
		assert.equal(donationWord(2), 'доната');
		assert.equal(donationWord(5), 'донатов');
		assert.equal(donationWord(21), 'донат');
		assert.equal(donationWord(111), 'донатов');
	});
});

describe('podium helpers', () => {
	it('maps the first three ranks to distinct accents and pedestal sizes', () => {
		assert.match(medalAccent(1), /warning/);
		assert.match(medalAccent(2), /slate/);
		assert.match(medalAccent(3), /orange/);
		assert.match(medalAccent(9), /orange/);
		assert.equal(podiumOrderClass(1), 'sm:order-2');
		assert.equal(podiumOrderClass(2), 'sm:order-1');
		assert.equal(podiumOrderClass(3), 'sm:order-3');
		assert.match(podiumPedestalClass(1), /\bh-16\b/);
		assert.match(podiumPedestalClass(2), /\bh-10\b/);
		assert.match(podiumPedestalClass(3), /\bh-6\b/);
	});
});

describe('splitDonors', () => {
	it('splits podium donors from the rest without mutating the input', () => {
		const donors = ['first', 'second', 'third', 'fourth', 'fifth'];
		const { topThree, rest } = splitDonors(donors);
		assert.deepEqual(topThree, ['first', 'second', 'third']);
		assert.deepEqual(rest, ['fourth', 'fifth']);
		assert.deepEqual(donors, ['first', 'second', 'third', 'fourth', 'fifth']);
		assert.deepEqual(splitDonors([]), { topThree: [], rest: [] });
	});
});
