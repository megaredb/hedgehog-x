import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	adjacentShowcaseIndex,
	showcaseBookHref,
	showcaseIndexForBook,
	showcaseVisibleIndex
} from './showcase-view';

const books = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('showcaseIndexForBook', () => {
	it('finds a book by the ?book= value', () => {
		assert.equal(showcaseIndexForBook(books, 'b'), 1);
		assert.equal(showcaseIndexForBook(books, 'c'), 2);
	});

	it('returns -1 for an absent or unknown book', () => {
		assert.equal(showcaseIndexForBook(books, null), -1);
		assert.equal(showcaseIndexForBook(books, ''), -1);
		assert.equal(showcaseIndexForBook(books, 'missing'), -1);
		assert.equal(showcaseIndexForBook([], 'a'), -1);
	});
});

describe('showcaseBookHref', () => {
	it('sets the book query param and keeps the rest of the URL', () => {
		assert.equal(
			showcaseBookHref('https://site.test/?category=mine#top', 'b'),
			'/?category=mine&book=b'
		);
	});

	it('keeps an existing query order when replacing the book', () => {
		assert.equal(showcaseBookHref('https://site.test/?book=a&ref=nav', 'c'), '/?book=c&ref=nav');
	});
});

describe('showcaseVisibleIndex', () => {
	it('ignores visibility reports while a programmatic scroll is running', () => {
		assert.equal(showcaseVisibleIndex(1, 0, true), null);
	});

	it('ignores a repeated report for the current slide', () => {
		assert.equal(showcaseVisibleIndex(0, 0, false), null);
	});

	it('returns the new index for a manual scroll', () => {
		assert.equal(showcaseVisibleIndex(2, 0, false), 2);
	});
});

describe('adjacentShowcaseIndex', () => {
	it('steps inside the slides', () => {
		assert.equal(adjacentShowcaseIndex(1, -1, 3), 0);
		assert.equal(adjacentShowcaseIndex(1, 1, 3), 2);
	});

	it('clamps at both edges and copes with an empty list', () => {
		assert.equal(adjacentShowcaseIndex(0, -1, 3), 0);
		assert.equal(adjacentShowcaseIndex(2, 1, 3), 2);
		assert.equal(adjacentShowcaseIndex(0, 1, 0), 0);
	});
});
