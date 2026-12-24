import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import { adminFormFeedback, type AdminFormPayload } from './admin-form-feedback';

const PATH = '/admin/users';

describe('adminFormFeedback', () => {
	it('ignores values that are not form payload objects', () => {
		for (const value of [null, undefined, 'ok', 42, true]) {
			assert.equal(adminFormFeedback(value, PATH), null);
		}
	});

	it('maps an error payload to an error toast', () => {
		assert.deepEqual(adminFormFeedback({ error: 'Не удалось сохранить' }, PATH), {
			kind: 'error',
			text: 'Не удалось сохранить'
		});
	});

	it('prefers the error over a success flag', () => {
		assert.deepEqual(adminFormFeedback({ success: true, error: 'Ошибка' }, PATH), {
			kind: 'error',
			text: 'Ошибка'
		});
	});

	it('uses the payload message for a success toast', () => {
		assert.deepEqual(adminFormFeedback({ success: true, message: 'Готово' }, PATH), {
			kind: 'success',
			text: 'Готово'
		});
	});

	it('falls back to the shared saved toast for a success payload without a message', () => {
		assert.deepEqual(adminFormFeedback({ success: true }, PATH), {
			kind: 'success',
			text: adminStrings.savedToast
		});
	});

	it('treats a success payload without a message field as the shared saved toast', () => {
		const payload: AdminFormPayload = { success: true, message: undefined };
		assert.deepEqual(adminFormFeedback(payload, PATH), {
			kind: 'success',
			text: adminStrings.savedToast
		});
	});

	it('stays silent for /admin/content and its nested routes', () => {
		for (const pathname of [
			'/admin/content',
			'/admin/content/book/1',
			'/admin/content?tab=books'
		]) {
			assert.equal(adminFormFeedback({ success: true, message: 'Готово' }, pathname), null);
			assert.equal(adminFormFeedback({ error: 'Ошибка' }, pathname), null);
		}
	});

	it('ignores a form result without success or error flags', () => {
		assert.equal(adminFormFeedback({ message: 'Готово' }, PATH), null);
		assert.equal(adminFormFeedback({ success: false }, PATH), null);
		assert.equal(adminFormFeedback({}, PATH), null);
	});
});
