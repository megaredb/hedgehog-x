import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveDialogSaveOutcome, shouldConfirmDialogDiscard } from './dialog-state';

const OPTIONS = {
	idKey: 'bookId',
	fallbackId: 'fallback-book',
	fallbackError: 'Не удалось сохранить книгу',
	retryError: 'Повторите попытку'
};

describe('resolveDialogSaveOutcome', () => {
	it('prefers the id from a successful action result', () => {
		assert.deepEqual(
			resolveDialogSaveOutcome({ type: 'success', data: { bookId: 'book-1' } }, OPTIONS),
			{
				kind: 'success',
				id: 'book-1'
			}
		);
	});

	it('keeps an empty returned id and falls back only when the field is missing', () => {
		assert.deepEqual(resolveDialogSaveOutcome({ type: 'success', data: { bookId: '' } }, OPTIONS), {
			kind: 'success',
			id: ''
		});
		assert.deepEqual(resolveDialogSaveOutcome({ type: 'success', data: undefined }, OPTIONS), {
			kind: 'success',
			id: 'fallback-book'
		});
		assert.deepEqual(
			resolveDialogSaveOutcome({ type: 'success' }, { ...OPTIONS, fallbackId: undefined }),
			{
				kind: 'success',
				id: ''
			}
		);
	});

	it('uses the server error on failure and the local default otherwise', () => {
		assert.deepEqual(
			resolveDialogSaveOutcome({ type: 'failure', data: { error: 'Название занято' } }, OPTIONS),
			{ kind: 'failure', message: 'Название занято' }
		);
		assert.deepEqual(resolveDialogSaveOutcome({ type: 'failure', data: {} }, OPTIONS), {
			kind: 'failure',
			message: OPTIONS.fallbackError
		});
		assert.deepEqual(resolveDialogSaveOutcome({ type: 'failure' }, OPTIONS), {
			kind: 'failure',
			message: OPTIONS.fallbackError
		});
	});

	it('treats redirects, errors and unknown result types as a retry', () => {
		for (const type of ['redirect', 'error', 'unknown', undefined]) {
			assert.deepEqual(resolveDialogSaveOutcome({ type }, OPTIONS), {
				kind: 'retry',
				message: OPTIONS.retryError
			});
		}
	});

	it('ignores non-object result data', () => {
		assert.deepEqual(resolveDialogSaveOutcome({ type: 'success', data: 'oops' }, OPTIONS), {
			kind: 'success',
			id: 'fallback-book'
		});
		assert.deepEqual(resolveDialogSaveOutcome({ type: 'failure', data: null }, OPTIONS), {
			kind: 'failure',
			message: OPTIONS.fallbackError
		});
	});
});

describe('shouldConfirmDialogDiscard', () => {
	it('guards only an edited dirty form that is not submitting', () => {
		assert.equal(shouldConfirmDialogDiscard(true, true, false), true);
		assert.equal(shouldConfirmDialogDiscard(true, true, true), false);
		assert.equal(shouldConfirmDialogDiscard(true, false, false), false);
		assert.equal(shouldConfirmDialogDiscard(false, true, false), false);
		assert.equal(shouldConfirmDialogDiscard(false, true, true), false);
	});
});
