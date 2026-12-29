import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	GUIDE_STEPS,
	clampGuideStepIndex,
	computeGuidePanelPlacement,
	guideTargetIsVisible,
	pickGuideBookId,
	pickGuideVolumeId
} from './guide-model';

describe('guide step model', () => {
	it('has 14 ordered steps with unique ids and non-empty copy', () => {
		assert.equal(GUIDE_STEPS.length, 14);
		assert.equal(GUIDE_STEPS[0].id, 'welcome');
		assert.equal(GUIDE_STEPS.at(-1)?.id, 'finale');
		assert.equal(new Set(GUIDE_STEPS.map((step) => step.id)).size, GUIDE_STEPS.length);
		for (const step of GUIDE_STEPS) {
			assert.ok(step.title.length > 0);
			assert.ok(step.description.length > 0);
		}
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
