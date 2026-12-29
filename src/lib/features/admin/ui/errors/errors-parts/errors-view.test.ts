import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import {
	ERROR_SOURCE_TABS,
	ERROR_STATUS_TABS,
	buildErrorsQuery,
	canOpenErrorFile,
	errorEntryHasDetails,
	errorSourceBadgeClass,
	errorSourceBadgeVariant,
	errorSourceLabel,
	errorsSourcePatch,
	errorsStatusPatch,
	formatErrorDateTime,
	isErrorSourceFilter,
	isErrorStatusFilter,
	resolveErrorsFilters
} from './errors-view';

describe('errors filters', () => {
	it('recognises the allowed status and source values', () => {
		for (const value of ['open', 'resolved', 'all']) assert.equal(isErrorStatusFilter(value), true);
		assert.equal(isErrorStatusFilter('server'), false);
		for (const value of ['all', 'server', 'client', 'media'])
			assert.equal(isErrorSourceFilter(value), true);
		assert.equal(isErrorSourceFilter('open'), false);
	});

	it('falls back to the default filters for unknown values', () => {
		assert.deepEqual(resolveErrorsFilters({ status: 'resolved', source: 'media' }), {
			status: 'resolved',
			source: 'media'
		});
		assert.deepEqual(resolveErrorsFilters({ status: 'wat', source: 'wat' }), {
			status: 'open',
			source: 'all'
		});
	});

	it('keeps the old tab query patches', () => {
		assert.deepEqual(errorsStatusPatch('resolved'), { status: 'resolved', page: '1' });
		assert.deepEqual(errorsStatusPatch('all'), { status: 'all', page: '1' });
		assert.deepEqual(errorsSourcePatch('server'), { source: 'server', page: '1' });
		assert.deepEqual(errorsSourcePatch('all'), { source: null, page: '1' });
	});

	it('lists the tabs in the original order', () => {
		assert.deepEqual(
			ERROR_STATUS_TABS.map((tab) => tab.value),
			['open', 'resolved', 'all']
		);
		assert.deepEqual(
			ERROR_SOURCE_TABS.map((tab) => tab.value),
			['all', 'server', 'client', 'media']
		);
		assert.equal(ERROR_STATUS_TABS[0].label, adminStrings.statusOpen);
		assert.equal(ERROR_SOURCE_TABS[3].label, adminStrings.sourceMedia);
	});

	it('rebuilds the query string without touching unrelated params', () => {
		const query = buildErrorsQuery('?status=all&page=2&utm=x', {
			source: 'server',
			page: '1'
		});
		assert.ok(query.startsWith('?'));
		const params = new URLSearchParams(query);
		assert.equal(params.get('status'), 'all');
		assert.equal(params.get('page'), '1');
		assert.equal(params.get('source'), 'server');
		assert.equal(params.get('utm'), 'x');
	});

	it('removes a param for the default source and returns an empty suffix when nothing is set', () => {
		assert.equal(buildErrorsQuery('?source=server&page=2', { source: null, page: '1' }), '?page=1');
		assert.equal(buildErrorsQuery('', { source: null }), '');
		assert.equal(buildErrorsQuery('?status=all', { status: 'all' }), '?status=all');
	});
});

describe('error log presentation', () => {
	it('formats dates as before and tolerates empty or invalid values', () => {
		assert.equal(formatErrorDateTime(null), '—');
		assert.equal(formatErrorDateTime(undefined), '—');
		assert.equal(formatErrorDateTime('not-a-date'), '—');
		assert.equal(formatErrorDateTime(new Date(2024, 4, 6, 15, 4, 5)), '06.05, 15:04:05');
		assert.equal(
			formatErrorDateTime(new Date(2024, 4, 6, 15, 4, 5).toISOString()),
			formatErrorDateTime(new Date(2024, 4, 6, 15, 4, 5))
		);
	});

	it('maps sources to the badges shown in the list', () => {
		assert.equal(errorSourceLabel('server'), 'SERVER');
		assert.equal(errorSourceLabel('media'), 'MEDIA');
		assert.equal(errorSourceLabel('client'), 'CLIENT');
		assert.equal(errorSourceLabel('other'), 'CLIENT');
		assert.equal(errorSourceBadgeVariant('server'), 'destructive');
		assert.equal(errorSourceBadgeVariant('media'), 'outline');
		assert.equal(errorSourceBadgeVariant('client'), 'secondary');
		assert.ok(errorSourceBadgeClass('media').includes('rose'));
		assert.equal(errorSourceBadgeClass('server'), '');
	});

	it('only opens a media file link for a safe, openable URL', () => {
		assert.equal(
			canOpenErrorFile({ source: 'media', url: 'https://cdn.example.test/a.jpg' }),
			true
		);
		assert.equal(canOpenErrorFile({ source: 'media', url: '/api/media?key=a' }), true);
		assert.equal(canOpenErrorFile({ source: 'media', url: 'javascript:alert(1)' }), false);
		assert.equal(canOpenErrorFile({ source: 'media', url: '//evil.test/a' }), false);
		assert.equal(canOpenErrorFile({ source: 'media', url: null }), false);
		assert.equal(
			canOpenErrorFile({ source: 'server', url: 'https://cdn.example.test/a.jpg' }),
			false
		);
	});

	it('shows the details block when a stack or a user agent exists', () => {
		assert.equal(errorEntryHasDetails({ stack: 'Error: x', userAgent: null }), true);
		assert.equal(errorEntryHasDetails({ stack: null, userAgent: 'Mozilla/5.0' }), true);
		assert.equal(errorEntryHasDetails({ stack: null, userAgent: null }), false);
	});
});
