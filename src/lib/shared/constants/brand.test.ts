import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APP_NAME, adminTitle, joinTitle, pageTitle } from '$lib/shared/constants/brand.js';

describe('brand title helpers', () => {
	it('keeps one canonical brand', () => {
		assert.equal(APP_NAME, 'HEDGEHOG.INC');
	});

	it('joins only non-empty parts with an em dash', () => {
		assert.equal(joinTitle(['Каталог', null, '', '  ', 'Тома']), 'Каталог — Тома');
		assert.equal(joinTitle([]), '');
	});

	it('formats page titles with the brand suffix', () => {
		assert.equal(pageTitle('Каталог'), 'Каталог — HEDGEHOG.INC');
		assert.equal(pageTitle(), 'HEDGEHOG.INC');
		assert.equal(pageTitle('   '), 'HEDGEHOG.INC');
		assert.equal(pageTitle('  Вход  '), 'Вход — HEDGEHOG.INC');
	});

	it('marks admin pages', () => {
		assert.equal(adminTitle('Трансляции'), 'Трансляции — HEDGEHOG.INC · админка');
		assert.equal(adminTitle(null), 'HEDGEHOG.INC · админка');
	});
});
