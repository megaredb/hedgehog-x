import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tabBarVariantClasses } from './tab-bar';

describe('tabBarVariantClasses', () => {
	it('mobile-список сам скрывает горизонтальный скроллбар', () => {
		const list = tabBarVariantClasses.mobile.list;
		assert.ok(list.includes('[scrollbar-width:none]'));
		assert.ok(list.includes('[&::-webkit-scrollbar]:hidden'));
		assert.ok(!/\btabs-scroll\b/.test(list));
	});

	it('каждый вариант задаёт полный набор классов', () => {
		for (const variant of Object.values(tabBarVariantClasses)) {
			for (const key of ['list', 'tab', 'active', 'inactive', 'icon'] as const) {
				assert.equal(typeof variant[key], 'string', key);
			}
		}
	});
});
