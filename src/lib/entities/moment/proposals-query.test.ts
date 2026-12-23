import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	DEFAULT_MOMENT_PROPOSALS_QUERY,
	hasActiveMomentProposalFilters,
	isInvalidMomentProposalDateRange,
	moscowDayEndExclusive,
	moscowDayStart,
	parseMomentProposalsQuery
} from '$lib/entities/moment/proposals-query';

describe('parseMomentProposalsQuery', () => {
	it('uses safe defaults without params', () => {
		assert.deepEqual(
			parseMomentProposalsQuery(new URLSearchParams()),
			DEFAULT_MOMENT_PROPOSALS_QUERY
		);
	});

	it('accepts all supported filters and sorts', () => {
		const query = parseMomentProposalsQuery(
			new URLSearchParams({
				q: '  встреча  ',
				status: 'rejected',
				action: 'update',
				sort: 'time-desc',
				createdFrom: '2026-03-01',
				createdTo: '2026-03-31',
				page: '3',
				pageSize: '50'
			})
		);
		assert.deepEqual(query, {
			q: 'встреча',
			status: 'rejected',
			action: 'update',
			sort: 'time-desc',
			createdFrom: '2026-03-01',
			createdTo: '2026-03-31',
			page: 3,
			pageSize: 50
		});
	});

	it('falls back on unknown filters, invalid dates, pages and page sizes', () => {
		const query = parseMomentProposalsQuery(
			new URLSearchParams({
				status: 'deleted',
				action: 'move',
				sort: 'popular',
				createdFrom: '2026-02-30',
				createdTo: 'not-a-date',
				page: '-5',
				pageSize: '100'
			})
		);
		assert.equal(query.status, 'all');
		assert.equal(query.action, 'all');
		assert.equal(query.sort, 'newest');
		assert.equal(query.createdFrom, null);
		assert.equal(query.createdTo, null);
		assert.equal(query.page, 1);
		assert.equal(query.pageSize, 25);
	});

	it('trims and caps a long search string and accepts only 25/50 page sizes', () => {
		const long = 'а'.repeat(200);
		const query = parseMomentProposalsQuery(
			new URLSearchParams({ q: long, pageSize: '50', page: '2.7' })
		);
		assert.equal(query.q.length, 120);
		assert.equal(query.pageSize, 50);
		assert.equal(query.page, 1);
	});
});

describe('moment proposal date helpers', () => {
	it('maps Moscow calendar days to UTC boundaries', () => {
		assert.equal(moscowDayStart('2026-03-05')?.toISOString(), '2026-03-04T21:00:00.000Z');
		assert.equal(moscowDayEndExclusive('2026-03-05')?.toISOString(), '2026-03-05T21:00:00.000Z');
		assert.equal(moscowDayStart(null), null);
		assert.equal(moscowDayStart('2026-02-30'), null);
		assert.equal(moscowDayEndExclusive('bad'), null);
	});

	it('detects an inverted date range', () => {
		const base = { ...DEFAULT_MOMENT_PROPOSALS_QUERY };
		assert.equal(isInvalidMomentProposalDateRange(base), false);
		assert.equal(
			isInvalidMomentProposalDateRange({
				...base,
				createdFrom: '2026-03-10',
				createdTo: '2026-03-01'
			}),
			true
		);
		assert.equal(
			isInvalidMomentProposalDateRange({
				...base,
				createdFrom: '2026-03-01',
				createdTo: '2026-03-10'
			}),
			false
		);
	});

	it('detects active filters without treating sort as a filter', () => {
		const base = { ...DEFAULT_MOMENT_PROPOSALS_QUERY };
		assert.equal(hasActiveMomentProposalFilters(base), false);
		assert.equal(hasActiveMomentProposalFilters({ ...base, sort: 'oldest' }), false);
		assert.equal(hasActiveMomentProposalFilters({ ...base, q: 'глава' }), true);
		assert.equal(hasActiveMomentProposalFilters({ ...base, status: 'approved' }), true);
		assert.equal(hasActiveMomentProposalFilters({ ...base, action: 'update' }), true);
		assert.equal(hasActiveMomentProposalFilters({ ...base, createdFrom: '2026-03-01' }), true);
		assert.equal(hasActiveMomentProposalFilters({ ...base, createdTo: '2026-03-01' }), true);
	});
});
