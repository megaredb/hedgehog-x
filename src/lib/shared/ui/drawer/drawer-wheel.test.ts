import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveDrawerWheelChain } from './drawer-wheel';

describe('drawer wheel chain', () => {
	it('routes wheel to the drawer body when a nested overflow container cannot scroll', () => {
		assert.equal(
			resolveDrawerWheelChain([{ overflowY: 'auto', scrollHeight: 1296, clientHeight: 1296 }]),
			'drawer'
		);
	});

	it('keeps native scrolling when a nested container really has overflow', () => {
		assert.equal(
			resolveDrawerWheelChain([{ overflowY: 'auto', scrollHeight: 1296, clientHeight: 600 }]),
			'native'
		);
	});

	it('does not intercept ordinary visible descendants', () => {
		assert.equal(
			resolveDrawerWheelChain([{ overflowY: 'visible', scrollHeight: 1296, clientHeight: 1296 }]),
			'none'
		);
	});

	it('prefers a real scrollable ancestor over an empty overflow sibling in the chain', () => {
		assert.equal(
			resolveDrawerWheelChain([
				{ overflowY: 'auto', scrollHeight: 1296, clientHeight: 1296 },
				{ overflowY: 'scroll', scrollHeight: 900, clientHeight: 400 }
			]),
			'native'
		);
	});
});
