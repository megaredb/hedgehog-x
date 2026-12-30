import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { GuideSettings } from '$lib/shared/types';
import {
	GUIDE_SEARCH_QUERY,
	GUIDE_STEPS,
	buildGuideSteps,
	clampGuideStepIndex,
	computeGuidePanelPlacement,
	guideTargetIsVisible,
	pickGuideBookId,
	pickGuideVolumeId
} from './guide-model';

describe('guide step model', () => {
	it('has 48 ordered steps with unique ids and non-empty copy', () => {
		assert.equal(GUIDE_STEPS.length, 48);
		assert.equal(GUIDE_STEPS[0].id, 'welcome');
		assert.equal(GUIDE_STEPS.at(-1)?.id, 'finale');
		assert.equal(new Set(GUIDE_STEPS.map((step) => step.id)).size, GUIDE_STEPS.length);
		for (const step of GUIDE_STEPS) {
			assert.ok(step.title.length > 0);
			assert.ok(step.description.length > 0);
			const targets =
				step.target === null ? [] : Array.isArray(step.target) ? step.target : [step.target];
			for (const target of targets)
				assert.ok(!target.includes('h1'), `${step.id} must not spotlight a heading`);
		}
		assert.ok(GUIDE_SEARCH_QUERY.length > 0);
		const byId = new Map(GUIDE_STEPS.map((step) => [step.id, step]));
		assert.deepEqual(byId.get('moments')?.route, { kind: 'volume', tab: 'illustrations' });
		assert.deepEqual(byId.get('chapterDownload')?.route, { kind: 'volume', tab: 'chapters' });
		assert.deepEqual(byId.get('pwa')?.route, {
			kind: 'static',
			path: '/settings',
			query: '?section=storage'
		});
		const ids = GUIDE_STEPS.map((step) => step.id);
		assert.ok(ids.indexOf('menuHome') < ids.indexOf('home'));
		assert.ok(ids.indexOf('home') < ids.indexOf('menuCatalog'));
		assert.ok(ids.indexOf('menuCatalog') < ids.indexOf('catalog'));
		assert.ok(ids.indexOf('menuCommunity') < ids.indexOf('community'));
		assert.ok(ids.indexOf('community') < ids.indexOf('menuSupport'));
		assert.ok(ids.indexOf('menuMore') < ids.indexOf('menuSettings'));
		assert.ok(ids.indexOf('menuSettings') < ids.indexOf('settings'));
		assert.ok(ids.indexOf('menuFeedback') < ids.indexOf('finale'));
		assert.equal(byId.get('menuHome')?.press, 'navigate');
		assert.equal(byId.get('menuMore')?.press, 'toggle');
		assert.equal(byId.get('menuFeedback')?.press, 'blocked');
		assert.equal(byId.get('menuAdmin')?.adminOnly, true);
		for (const step of GUIDE_STEPS.filter((item) => item.press)) {
			assert.ok(step.target, `${step.id} needs a target for its press action`);
		}
		for (const id of ['notificationSettings', 'support', 'walletLink', 'boosty', 'telegramQr']) {
			assert.ok(byId.has(id as never), `missing guide step ${id}`);
		}
		assert.deepEqual(byId.get('notificationSettings')?.route, {
			kind: 'static',
			path: '/settings',
			query: '?section=notifications'
		});
		for (const id of ['support', 'walletLink', 'boosty', 'telegramQr']) {
			const route = byId.get(id as never)?.route;
			assert.equal(route?.kind, 'static');
			assert.equal(route && 'path' in route ? route.path : '', '/support');
		}
	});

	it('builds enabled steps in admin order with overridden texts and audio', () => {
		const settings: GuideSettings = {
			steps: GUIDE_STEPS.map((step) => ({
				id: step.id,
				enabled: step.id !== 'search',
				title: step.id === 'welcome' ? 'Свой заголовок' : step.title,
				description: step.description,
				audioUrl: step.id === 'welcome' ? '/api/media/guide/welcome.mp3' : ''
			})).reverse()
		};
		const built = buildGuideSteps(settings);
		assert.equal(built.length, GUIDE_STEPS.length - 3);
		assert.equal(
			built.some((step) => step.id === 'search'),
			false
		);
		assert.equal(built.at(0)?.id, 'finale');
		assert.equal(built.find((step) => step.id === 'welcome')?.title, 'Свой заголовок');
		assert.equal(
			built.find((step) => step.id === 'welcome')?.audioUrl,
			'/api/media/guide/welcome.mp3'
		);
	});

	it('returns no steps when all are disabled and appends ids missing from old config', () => {
		const allDisabled: GuideSettings = {
			steps: GUIDE_STEPS.map((step) => ({
				id: step.id,
				enabled: false,
				title: step.title,
				description: step.description,
				audioUrl: ''
			}))
		};
		assert.equal(buildGuideSteps(allDisabled).length, 0);
		assert.equal(buildGuideSteps(allDisabled, { isAdmin: true }).length, 0);
		const catalog = GUIDE_STEPS.find((step) => step.id === 'catalog');
		assert.ok(catalog);
		const oldConfig: GuideSettings = {
			steps: [
				{
					id: catalog.id,
					enabled: true,
					title: catalog.title,
					description: catalog.description,
					audioUrl: ''
				}
			]
		};
		const built = buildGuideSteps(oldConfig);
		assert.equal(built.length, GUIDE_STEPS.length - 2);
		assert.equal(built[0].id, 'catalog');
	});

	it('filters admin-only menu steps unless the session is an admin', () => {
		const plain = buildGuideSteps(null);
		const admin = buildGuideSteps(null, { isAdmin: true });
		assert.equal(admin.length - plain.length, 2);
		assert.equal(
			plain.some((step) => step.adminOnly),
			false
		);
		assert.ok(admin.some((step) => step.id === 'menuAdmin'));
		assert.ok(admin.some((step) => step.id === 'admin'));
		assert.equal(
			plain.some((step) => step.id === 'menuAdmin'),
			false
		);
	});

	it('clamps step indexes', () => {
		assert.equal(clampGuideStepIndex(-1), 0);
		assert.equal(clampGuideStepIndex(3), 3);
		assert.equal(clampGuideStepIndex(999), GUIDE_STEPS.length - 1);
		assert.equal(clampGuideStepIndex(Number.NaN), 0);
	});
});

describe('guide link pickers', () => {
	it('picks the first catalog book and ignores catalog/search links', () => {
		assert.equal(
			pickGuideBookId([
				'/books',
				'/books?sort=new',
				'/books/book-id/chapter',
				'/books/book%20one',
				'/books/second-book'
			]),
			'book one'
		);
		assert.equal(pickGuideBookId(['/books', '/broadcasts']), null);
	});

	it('picks only a volume link that belongs to the requested book', () => {
		assert.equal(
			pickGuideVolumeId(
				['/books/other/vol-other', '/books/book-id/vol-one?from=book', '/books/book-id/vol-two'],
				'book-id'
			),
			'vol-one'
		);
		assert.equal(pickGuideVolumeId(['/books/book-id'], 'book-id'), null);
	});
});

describe('guide panel placement', () => {
	const viewport = { width: 1000, height: 800 };
	const panel = { width: 416, height: 300 };
	it('centers the panel when there is no target', () => {
		const placement = computeGuidePanelPlacement(null, viewport, panel);
		assert.equal(placement.left, 292);
		assert.equal(placement.top, 250);
	});

	it('places the panel below a target when there is room', () => {
		const placement = computeGuidePanelPlacement(
			{ left: 200, top: 100, right: 300, bottom: 140, width: 100, height: 40 },
			viewport,
			panel
		);
		assert.equal(placement.left, 42);
		assert.equal(placement.top, 156);
	});

	it('places it above when the bottom has no room', () => {
		const placement = computeGuidePanelPlacement(
			{ left: 200, top: 700, right: 300, bottom: 740, width: 100, height: 40 },
			viewport,
			panel
		);
		assert.equal(placement.top, 384);
	});

	it('places the panel to the side when neither above nor below fits', () => {
		const placement = computeGuidePanelPlacement(
			{ left: 500, top: 80, right: 700, bottom: 120, width: 200, height: 40 },
			{ width: 1400, height: 400 },
			{ width: 300, height: 300 }
		);
		assert.equal(placement.left, 716);
		assert.equal(placement.top, 80);
	});

	it('clamps horizontal placement to the viewport margins', () => {
		const left = computeGuidePanelPlacement(
			{ left: 0, top: 20, right: 20, bottom: 60, width: 20, height: 40 },
			viewport,
			panel
		);
		const right = computeGuidePanelPlacement(
			{ left: 980, top: 20, right: 1020, bottom: 60, width: 40, height: 40 },
			viewport,
			panel
		);
		assert.equal(left.left, 16);
		assert.equal(right.left, 568);
	});

	it('detects blank and visible target rects', () => {
		assert.equal(guideTargetIsVisible({ width: 0, height: 0 }), false);
		assert.equal(guideTargetIsVisible({ width: 10, height: 10 }), true);
	});
});
