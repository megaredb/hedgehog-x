import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	escapeSearchLike,
	normalizeSearchQuery,
	searchLikePattern,
	searchMatchesText,
	searchSnippet
} from './search';

describe('global search query helpers', () => {
	it('collapses surrounding and repeated whitespace', () => {
		assert.equal(normalizeSearchQuery('  Том  1 \n '), 'Том 1');
		assert.equal(normalizeSearchQuery(undefined), '');
		assert.equal(normalizeSearchQuery(null), '');
	});

	it('escapes LIKE wildcards instead of turning the query into a pattern', () => {
		assert.equal(escapeSearchLike('50%_'), '50\\%\\_');
		assert.equal(escapeSearchLike('a\\b'), 'a\\\\b');
		assert.equal(searchLikePattern('том'), '%том%');
		assert.equal(searchLikePattern('%'), '%\\%%');
	});

	it('builds a short single-line snippet', () => {
		assert.equal(searchSnippet('  a\n b  '), 'a b');
		assert.equal(searchSnippet('', 20), '');
		assert.equal(searchSnippet('12345', 4), '123…');
		assert.equal(searchSnippet(null), '');
	});

	it('matches every token case-insensitively', () => {
		assert.equal(searchMatchesText('Повелитель. Том 1', 'повел том'), true);
		assert.equal(searchMatchesText('Повелитель. Том 1', 'повел магия'), false);
		assert.equal(searchMatchesText('anything', '   '), false);
	});
});
