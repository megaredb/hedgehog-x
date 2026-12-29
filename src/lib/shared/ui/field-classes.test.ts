import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formControlClass } from './field-classes';

describe('shared form control class layer', () => {
	const tokens = new Set(formControlClass.split(/\s+/));

	it('держит общие состояния контрола в одном месте', () => {
		for (const token of [
			'border-input',
			'bg-transparent',
			'placeholder:text-muted-foreground',
			'focus-visible:border-ring',
			'focus-visible:ring-3',
			'disabled:cursor-not-allowed',
			'disabled:opacity-50',
			'aria-invalid:border-destructive',
			'aria-invalid:ring-3',
			'dark:bg-input/30'
		]) {
			assert.ok(tokens.has(token), `нет токена ${token}`);
		}
	});

	it('не задаёт размеры, ширину или отступы конкретного контрола', () => {
		for (const token of ['h-9', 'h-8', 'min-h-16', 'w-full', 'w-fit', 'px-2.5', 'py-2']) {
			assert.ok(!tokens.has(token), `размерный токен уехал в общий слой: ${token}`);
		}
	});
});
