import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	GUIDE_SEARCH_QUERY,
	GUIDE_STEPS,
	clampGuideStepIndex,
	computeGuidePanelPlacement,
	guideTargetIsVisible,
	pickGuideBookId,
	pickGuideVolumeId
} from './guide-model';

describe('guide step model', () => {
	it('has 20 ordered steps with unique ids and non-empty copy', () => {
		assert.equal(GUIDE_STEPS.length, 20);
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
