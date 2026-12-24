import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readAuthQueryError, resolveAuthReturnPath } from './auth-flow';
import { strings } from '$lib/shared/constants';

const params = (search: string) => new URLSearchParams(search);

describe('resolveAuthReturnPath', () => {
	const auth = '/auth';
	const home = '/';

	it('falls back to home when there are no return params', () => {
		assert.equal(resolveAuthReturnPath(params(''), auth, home), '/');
	});

	it('prefers the canonical from over the legacy redirect', () => {
		assert.equal(
			resolveAuthReturnPath(params('from=/profile&redirect=/downloads'), auth, home),
			'/profile'
		);
	});

	it('supports the legacy redirect param when from is absent', () => {
		assert.equal(
			resolveAuthReturnPath(params('redirect=/admin/users'), auth, home),
			'/admin/users'
		);
	});

	it('rejects external and protocol-relative targets', () => {
		assert.equal(
			resolveAuthReturnPath(params('from=https://evil.example/profile'), auth, home),
			'/'
		);
		assert.equal(resolveAuthReturnPath(params('from=//evil.example/profile'), auth, home), '/');
		assert.equal(resolveAuthReturnPath(params('from=/\\evil.example'), auth, home), '/');
	});

	it('prevents a loop back to the auth page', () => {
		assert.equal(resolveAuthReturnPath(params('from=/auth'), auth, home), '/');
	});

	it('keeps the query string and hash of an internal target', () => {
		assert.equal(
			resolveAuthReturnPath(params('from=%2Fprofile%3Ftab%3Daccounts%23top'), auth, home),
			'/profile?tab=accounts#top'
		);
	});
});

describe('readAuthQueryError', () => {
	it('returns null when there is no error', () => {
		assert.equal(readAuthQueryError(params('')), null);
		assert.equal(readAuthQueryError(params('from=/profile')), null);
	});

	it('maps the blocked flag to the blocked message', () => {
		assert.deepEqual(readAuthQueryError(params('blocked=1')), {
			blocked: true,
			message: strings.auth.blockedError
		});
	});

	it('maps access_denied to the cancellation message', () => {
		assert.deepEqual(readAuthQueryError(params('error=access_denied')), {
			blocked: false,
			message: strings.auth.accessDeniedError
		});
	});

	it('decodes and cleans provider-prefixed errors', () => {
		assert.deepEqual(readAuthQueryError(params('error=Telegram_oauth%3A%20invalid%20state')), {
			blocked: false,
			message: 'invalid state'
		});
	});

	it('falls back to error_description', () => {
		assert.deepEqual(readAuthQueryError(params('error_description=signup_disabled')), {
			blocked: false,
			message: 'signup_disabled'
		});
	});

	it('keeps malformed percent-encoding instead of throwing', () => {
		assert.deepEqual(readAuthQueryError(params('error=%25E0%25A4%25A')), {
			blocked: false,
			message: '%E0%A4%A'
		});
	});

	it('gives the blocked flag priority over OAuth error params', () => {
		assert.deepEqual(readAuthQueryError(params('blocked=1&error=access_denied')), {
			blocked: true,
			message: strings.auth.blockedError
		});
	});
});
