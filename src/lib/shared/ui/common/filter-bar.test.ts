import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	FILTER_PERIOD_OPTIONS,
	getActiveFilterChips,
	hasActiveListFilters
} from '$lib/shared/ui/common/filter-bar';

const sourceOptions = [
	{ value: 'all', label: 'Все источники' },
	{ value: 'telegram', label: 'Telegram' },
	{ value: 'manual', label: 'Вручную' }
];

describe('filter-bar', () => {
	describe('hasActiveListFilters', () => {
		it('is false without narrowing filters', () => {
			assert.equal(hasActiveListFilters({ search: '', period: 'all', source: 'all' }), false);
			assert.equal(hasActiveListFilters({ search: '   ', period: 'all', source: 'all' }), false);
		});

		it('is true for a query, a period, or a source', () => {
			assert.equal(hasActiveListFilters({ search: 'анна', period: 'all', source: 'all' }), true);
			assert.equal(hasActiveListFilters({ search: '', period: '30', source: 'all' }), true);
			assert.equal(hasActiveListFilters({ search: '', period: 'all', source: 'telegram' }), true);
		});
	});

	describe('getActiveFilterChips', () => {
		it('returns no chips for default filters', () => {
			assert.deepEqual(getActiveFilterChips({ period: 'all', source: 'all', sourceOptions }), []);
		});

		it('returns the period label before the source label', () => {
			assert.deepEqual(getActiveFilterChips({ period: '30', source: 'telegram', sourceOptions }), [
				{ field: 'period', label: '30 дней' },
				{ field: 'source', label: 'Telegram' }
			]);
		});

		it('skips values that are not present in the options', () => {
			assert.deepEqual(
				getActiveFilterChips({ period: 'unknown', source: 'unknown', sourceOptions }),
				[]
			);
		});

		it('offers all three periods plus the default', () => {
			assert.deepEqual(
				FILTER_PERIOD_OPTIONS.map((option) => option.value),
				['all', '30', '365']
			);
		});
	});
});
