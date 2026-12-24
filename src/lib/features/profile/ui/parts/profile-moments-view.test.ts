import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildMomentProposalFilterSearch,
	momentActionLabel,
	proposalStatusClass,
	proposalStatusLabel
} from './profile-moments-view';
import { strings } from '$lib/shared/constants';

describe('moment proposal view labels', () => {
	it('maps all proposal statuses to their Russian labels', () => {
		assert.equal(proposalStatusLabel('approved'), strings.profile.momentStatusApproved);
		assert.equal(proposalStatusLabel('rejected'), strings.profile.momentStatusRejected);
		assert.equal(proposalStatusLabel('pending'), strings.profile.momentStatusPending);
	});

	it('falls back to the pending label for unknown statuses', () => {
		assert.equal(proposalStatusLabel('unknown'), strings.profile.momentStatusPending);
	});

	it('maps statuses to distinct tone classes', () => {
		const pending = proposalStatusClass('pending');
		assert.match(proposalStatusClass('approved'), /success/);
		assert.match(proposalStatusClass('rejected'), /destructive/);
		assert.match(pending, /warning/);
		assert.notEqual(pending, proposalStatusClass('approved'));
	});

	it('labels update proposals and defaults everything else to a new proposal', () => {
		assert.equal(momentActionLabel('update'), strings.profileMoments.actionUpdateBadge);
		assert.equal(momentActionLabel('create'), strings.profileMoments.actionCreateBadge);
		assert.equal(momentActionLabel('other'), strings.profileMoments.actionCreateBadge);
	});
});

describe('buildMomentProposalFilterSearch', () => {
	it('returns an empty string when all filters are empty', () => {
		assert.equal(buildMomentProposalFilterSearch({}), '');
		assert.equal(
			buildMomentProposalFilterSearch({ q: '   ', status: '', action: '', pageSize: '', sort: '' }),
			''
		);
	});

	it('keeps the query order q, status, action, sort, pageSize, dates', () => {
		assert.equal(
			buildMomentProposalFilterSearch({
				q: '  глава  ',
				status: 'approved',
				action: 'update',
				sort: 'time-desc',
				pageSize: 50,
				createdFrom: '2026-01-01',
				createdTo: '2026-02-01'
			}),
			'q=%D0%B3%D0%BB%D0%B0%D0%B2%D0%B0&status=approved&action=update&sort=time-desc&pageSize=50&createdFrom=2026-01-01&createdTo=2026-02-01'
		);
	});

	it('omits empty select values and missing dates', () => {
		assert.equal(
			buildMomentProposalFilterSearch({
				q: 'маяк',
				status: '',
				action: 'create',
				sort: '',
				pageSize: '25',
				createdFrom: '2026-03-01',
				createdTo: null
			}),
			'q=%D0%BC%D0%B0%D1%8F%D0%BA&action=create&pageSize=25&createdFrom=2026-03-01'
		);
	});

	it('encodes query characters so the URL round-trips through URLSearchParams', () => {
		const search = buildMomentProposalFilterSearch({ q: 'a&b=c' });
		assert.deepEqual([...new URLSearchParams(search).entries()], [['q', 'a&b=c']]);
	});
});
