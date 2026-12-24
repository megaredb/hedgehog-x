import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pageTitle, strings } from '$lib/shared/constants';
import { OFFLINE_DATA_ERROR_MESSAGE } from '$lib/shared/lib/page-cache';
import {
	isOfflineRouteError,
	resolveRouteError,
	routeErrorKind,
	type RouteErrorInput
} from './error-state';

const BASE: RouteErrorInput = {
	status: 500,
	message: null,
	offline: false,
	browser: true,
	online: true,
	forceOffline: false
};

describe('offline error detection', () => {
	it('accepts the explicit flag and the offline cache-miss message', () => {
		assert.equal(isOfflineRouteError({ ...BASE, status: 404, offline: true }), true);
		assert.equal(isOfflineRouteError({ ...BASE, message: OFFLINE_DATA_ERROR_MESSAGE }), true);
		assert.equal(isOfflineRouteError(BASE), false);
	});

	it('treats a 503 as offline only in the browser when offline or forced offline', () => {
		assert.equal(isOfflineRouteError({ ...BASE, status: 503, online: false }), true);
		assert.equal(isOfflineRouteError({ ...BASE, status: 503, forceOffline: true }), true);
		assert.equal(isOfflineRouteError({ ...BASE, status: 503 }), false);
		assert.equal(
			isOfflineRouteError({
				...BASE,
				status: 503,
				browser: false,
				online: false,
				forceOffline: true
			}),
			false
		);
		assert.equal(isOfflineRouteError({ ...BASE, status: 500, online: false }), false);
	});
});

describe('route error kind', () => {
	it('prefers offline over not-found, then falls back to generic', () => {
		assert.equal(routeErrorKind({ ...BASE, status: 404, offline: true }), 'offline');
		assert.equal(routeErrorKind({ ...BASE, status: 404 }), 'not-found');
		assert.equal(routeErrorKind({ ...BASE, status: 403 }), 'generic');
	});
});

describe('resolveRouteError', () => {
	it('returns the offline view with its own badge, heading and document title', () => {
		const view = resolveRouteError({ ...BASE, status: 503, online: false });
		assert.equal(view.kind, 'offline');
		assert.equal(view.badge, strings.errors.offlineBadge);
		assert.equal(view.heading, strings.errors.offlineTitle);
		assert.equal(view.description, strings.errors.offlineDescription);
		assert.equal(view.documentTitle, pageTitle(strings.errors.offlineTitle));
	});

	it('falls back to the not-found description for default 404 messages', () => {
		for (const message of [
			null,
			'',
			'Not Found',
			strings.errors.notFoundTitle,
			'Внутренняя ошибка сервера'
		]) {
			const view = resolveRouteError({ ...BASE, status: 404, message });
			assert.equal(view.kind, 'not-found');
			assert.equal(view.badge, `${strings.errors.codePrefix} 404`);
			assert.equal(view.heading, strings.errors.notFoundTitle);
			assert.equal(view.description, strings.errors.notFoundDescription);
			assert.equal(view.documentTitle, pageTitle(strings.errors.notFoundTitle));
		}
	});

	it('keeps a custom 404 message as the description', () => {
		const view = resolveRouteError({ ...BASE, status: 404, message: 'Книга не найдена' });
		assert.equal(view.description, 'Книга не найдена');
	});

	it('uses the generic heading and description fallback for other errors', () => {
		const bare = resolveRouteError({ ...BASE, status: 500 });
		assert.equal(bare.kind, 'generic');
		assert.equal(bare.badge, `${strings.errors.codePrefix} 500`);
		assert.equal(bare.heading, strings.errors.genericTitle);
		assert.equal(bare.description, strings.errors.genericDescription);
		assert.equal(bare.documentTitle, pageTitle('500'));

		const custom = resolveRouteError({ ...BASE, status: 418, message: 'Чайник' });
		assert.equal(custom.description, 'Чайник');
		assert.equal(custom.heading, strings.errors.genericTitle);
		assert.equal(custom.documentTitle, pageTitle('418'));
	});
});
