import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildMobileLayers, findRootId, rootTabItems } from './navigation-model';
import type { NavItem } from './navigation-types';

const item = (id: string, mobile?: NavItem['mobile']): NavItem => ({
	id,
	title: id,
	content: (() => {}) as unknown as NavItem['content'],
	...{ mobile }
});

const byId = new Map([
	['details', item('details', { presentation: 'replace' })],
	['program', item('program', { presentation: 'replace' })],
	['schedule', item('schedule', { presentation: 'stack' })],
	['time', item('time', { presentation: 'replace', disableSwipeClose: true })],
	['review', item('review', { presentation: 'stack' })]
]);

describe('adaptive navigation mobile layers', () => {
	it('keeps replace levels in one layer and starts a layer on stack', () => {
		const layers = buildMobileLayers(
			[
				{ id: 'details', key: 1 },
				{ id: 'program', key: 2 },
				{ id: 'schedule', key: 3 },
				{ id: 'time', key: 4 },
				{ id: 'review', key: 5 }
			],
			byId
		);
		assert.deepEqual(
			layers.map((layer) => layer.key),
			[1, 3, 5]
		);
		assert.deepEqual(
			layers[0].entries.map((entry) => entry.id),
			['details', 'program']
		);
		assert.deepEqual(
			layers[1].entries.map((entry) => entry.id),
			['schedule', 'time']
		);
		assert.equal(layers[0].contentKey, 2);
		assert.equal(layers[1].contentKey, 4);
		assert.equal(layers[1].canGoBack, true);
		assert.equal(layers[1].disableSwipeClose, true);
		assert.equal(layers[0].isRootLayer, true);
		assert.equal(layers[2].isRootLayer, false);
	});

	it('a layer with one replace step has no back arrow of its own', () => {
		const layers = buildMobileLayers([{ id: 'details', key: 1 }], byId);
		assert.equal(layers.length, 1);
		assert.equal(layers[0].canGoBack, false);
	});

	it('builds desktop root tabs and the first root id', () => {
		const tabs: NavItem[] = [
			{ ...item('details', { presentation: 'replace' }), desktop: { presentation: 'tab' } },
			{ ...item('schedule', { presentation: 'stack' }), desktop: { presentation: 'modal' } }
		];
		assert.deepEqual(
			rootTabItems(tabs).map((value) => value.id),
			['details']
		);
		assert.equal(findRootId(tabs), 'details');
		assert.equal(findRootId(tabs, 'schedule'), 'schedule');
	});
});
