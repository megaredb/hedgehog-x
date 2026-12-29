import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clampSearchIndex, highlightSearchParts, moveSearchIndex } from './model';
import { SEARCH_STATIC_ENTRIES } from '$lib/shared/lib/search-index';
import { SETTINGS_SECTIONS } from '$lib/features/settings/ui/parts/settingsSections';

describe('global search highlighting', () => {
	it('splits matched query tokens from the title without HTML', () => {
		assert.deepEqual(highlightSearchParts('Реинкарнация безработного', 'реин'), [
			{ text: 'Реин', match: true },
			{ text: 'карнация безработного', match: false }
		]);
	});

	it('highlights every whitespace-separated token in one pass', () => {
		const parts = highlightSearchParts('Том 1. Начало', 'том 1');
		assert.equal(
			parts
				.filter((part) => part.match)
				.map((part) => part.text)
				.join('|'),
			'Том|1'
		);
		assert.equal(parts.map((part) => part.text).join(''), 'Том 1. Начало');
	});

	it('treats regex metacharacters as plain text', () => {
		assert.deepEqual(highlightSearchParts('a+b(c)', '+'), [
			{ text: 'a', match: false },
			{ text: '+', match: true },
			{ text: 'b(c)', match: false }
		]);
	});

	it('returns the text unchanged without a query or a title', () => {
		assert.deepEqual(highlightSearchParts('Том 1', ''), [{ text: 'Том 1', match: false }]);
		assert.deepEqual(highlightSearchParts('', 'том'), []);
	});
});

describe('global search keyboard index', () => {
	it('moves down and wraps around at the edges', () => {
		assert.equal(moveSearchIndex(0, 1, 5), 1);
		assert.equal(moveSearchIndex(4, 1, 5), 0);
		assert.equal(moveSearchIndex(0, -1, 5), 4);
		assert.equal(moveSearchIndex(0, 1, 0), 0);
	});

	it('clamps stale indexes to the current list', () => {
		assert.equal(clampSearchIndex(5, 3), 2);
		assert.equal(clampSearchIndex(-1, 3), 0);
		assert.equal(clampSearchIndex(2, 0), 0);
	});
});

describe('global search settings catalogue', () => {
	it('mirrors the real settings sections and their deep links', () => {
		const settings = SEARCH_STATIC_ENTRIES.filter((entry) => entry.group === 'settings');
		assert.deepEqual(
			settings.map((entry) => entry.id),
			SETTINGS_SECTIONS.map((section) => `settings-${section.id}`)
		);
		for (const section of SETTINGS_SECTIONS) {
			const entry = settings.find((item) => item.id === `settings-${section.id}`);
			assert.equal(entry?.title, section.label);
			assert.equal(entry?.subtitle, section.description);
			assert.equal(entry?.href, `/settings?section=${section.id}`);
		}
	});
});
