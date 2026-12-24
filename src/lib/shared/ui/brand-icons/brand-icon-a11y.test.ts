import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { brandIconA11y } from './brand-icon-a11y';

describe('brandIconA11y', () => {
	it('смысловая иконка объявляется как img с подписью', () => {
		assert.deepEqual(brandIconA11y('Telegram'), {
			role: 'img',
			'aria-label': 'Telegram',
			'aria-hidden': undefined
		});
	});

	it('декоративная иконка скрыта и не дублирует подпись', () => {
		assert.deepEqual(brandIconA11y('Telegram', true), {
			role: undefined,
			'aria-label': undefined,
			'aria-hidden': 'true'
		});
	});
});
