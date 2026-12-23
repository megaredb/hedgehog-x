import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formBool, formText } from '$lib/shared/lib/form';

describe('shared form helpers', () => {
	it('trims text and applies an optional length cap', () => {
		const form = new FormData();
		form.set('title', '  Hello world  ');
		assert.equal(formText(form, 'title'), 'Hello world');
		assert.equal(formText(form, 'title', 5), 'Hello');
		assert.equal(formText(form, 'missing'), '');
	});

	it('reads checkbox-style booleans with a fallback', () => {
		const form = new FormData();
		form.set('enabled', 'true');
		form.set('plain', 'on');
		form.set('disabled', 'false');
		assert.equal(formBool(form, 'enabled'), true);
		assert.equal(formBool(form, 'plain'), true);
		assert.equal(formBool(form, 'disabled'), false);
		assert.equal(formBool(form, 'missing'), false);
		assert.equal(formBool(form, 'missing', true), true);
	});
});
