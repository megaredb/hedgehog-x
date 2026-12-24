import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	isDevBoardRoute,
	isOfflineWarmBannerVisible,
	offlineWarmPercent,
	offlineWarmResumeMode,
	showsAppBreadcrumbs
} from './route-shell';

describe('dev board route branch', () => {
	it('matches only the dev UI board path and its children', () => {
		assert.equal(isDevBoardRoute('/dev/ui-board'), true);
		assert.equal(isDevBoardRoute('/dev/ui-board/'), true);
		assert.equal(isDevBoardRoute('/dev/ui-board/chrome'), true);
		assert.equal(isDevBoardRoute('/dev/ui-boardx'), false);
		assert.equal(isDevBoardRoute('/dev'), false);
		assert.equal(isDevBoardRoute('/'), false);
	});
});

describe('breadcrumb visibility', () => {
	it('hides breadcrumbs for broadcast children, but not the broadcasts index', () => {
		assert.equal(showsAppBreadcrumbs('/broadcasts/'), false);
		assert.equal(showsAppBreadcrumbs('/broadcasts/live-1'), false);
		assert.equal(showsAppBreadcrumbs('/broadcasts'), true);
		assert.equal(showsAppBreadcrumbs('/books/book-1'), true);
	});
});

describe('offline warm banner visibility', () => {
	it('shows while warming regardless of the installed-PWA gate', () => {
		assert.equal(
			isOfflineWarmBannerVisible({ browser: true, offlineWarmAllowed: false, status: 'running' }),
			true
		);
		assert.equal(
			isOfflineWarmBannerVisible({ browser: true, offlineWarmAllowed: true, status: 'running' }),
			true
		);
	});

	it('shows a paused warm only when warming is allowed and hides idle/done', () => {
		assert.equal(
			isOfflineWarmBannerVisible({ browser: true, offlineWarmAllowed: true, status: 'paused' }),
			true
		);
		assert.equal(
			isOfflineWarmBannerVisible({ browser: true, offlineWarmAllowed: false, status: 'paused' }),
			false
		);
		assert.equal(
			isOfflineWarmBannerVisible({ browser: true, offlineWarmAllowed: true, status: 'idle' }),
			false
		);
		assert.equal(
			isOfflineWarmBannerVisible({ browser: true, offlineWarmAllowed: true, status: 'done' }),
			false
		);
	});

	it('never renders during SSR', () => {
		assert.equal(
			isOfflineWarmBannerVisible({ browser: false, offlineWarmAllowed: true, status: 'running' }),
			false
		);
	});
});

describe('offline warm progress percent', () => {
	const state = (
		over: Partial<Record<'bytesDone' | 'bytesTotal' | 'completed' | 'total', number>>
	) => ({
		bytesDone: 0,
		bytesTotal: 0,
		completed: 0,
		total: 0,
		...over
	});

	it('prefers bytes and falls back to object counts', () => {
		assert.equal(
			offlineWarmPercent(state({ bytesDone: 25, bytesTotal: 100, completed: 1, total: 2 })),
			25
		);
		assert.equal(offlineWarmPercent(state({ completed: 1, total: 4 })), 25);
		assert.equal(offlineWarmPercent(state({})), 0);
	});

	it('clamps to a CSS width range', () => {
		assert.equal(offlineWarmPercent(state({ bytesDone: 200, bytesTotal: 100 })), 100);
		assert.equal(offlineWarmPercent(state({ bytesDone: -10, bytesTotal: 100 })), 0);
		assert.equal(offlineWarmPercent(state({ completed: 5, total: 4 })), 100);
	});

	it('ignores non-finite input', () => {
		assert.equal(offlineWarmPercent(state({ bytesDone: 1, bytesTotal: 0, total: 0 })), 0);
	});
});

describe('offline warm resume mode', () => {
	it('opens settings while forced offline and resumes otherwise', () => {
		assert.equal(offlineWarmResumeMode(true), 'settings');
		assert.equal(offlineWarmResumeMode(false), 'resume');
	});
});
