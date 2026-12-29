import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminStrings } from '$lib/shared/constants';
import {
	canSubmitDelete,
	deleteCheckboxValue,
	deleteConfirmBlocked,
	deleteFailureMessage,
	deleteResultOutcome
} from './delete-confirm';

describe('delete result outcome', () => {
	it('maps success and failure results to their branches', () => {
		assert.equal(deleteResultOutcome('success'), 'deleted');
		assert.equal(deleteResultOutcome('failure'), 'failed');
	});

	it('treats redirects, errors and unknown results as a server error', () => {
		assert.equal(deleteResultOutcome('redirect'), 'error');
		assert.equal(deleteResultOutcome('error'), 'error');
		assert.equal(deleteResultOutcome(''), 'error');
	});
});

describe('delete failure message', () => {
	it('uses the action error text when present', () => {
		assert.equal(deleteFailureMessage({ error: 'Нельзя удалить' }), 'Нельзя удалить');
	});

	it('falls back to the shared message without a string error', () => {
		assert.equal(deleteFailureMessage(undefined), adminStrings.deleteRecordFailed);
		assert.equal(deleteFailureMessage(null), adminStrings.deleteRecordFailed);
		assert.equal(deleteFailureMessage({}), adminStrings.deleteRecordFailed);
		assert.equal(deleteFailureMessage({ error: 42 }), adminStrings.deleteRecordFailed);
	});
});

describe('delete confirmation guards', () => {
	it('blocks the confirm button only for an unticked required confirmation', () => {
		assert.equal(deleteConfirmBlocked(true, false), true);
		assert.equal(deleteConfirmBlocked(true, true), false);
		assert.equal(deleteConfirmBlocked(false, false), false);
	});

	it('does not submit while pending or while the confirmation is unticked', () => {
		assert.equal(
			canSubmitDelete({ pending: false, requireConfirmation: true, confirmed: false }),
			false
		);
		assert.equal(
			canSubmitDelete({ pending: false, requireConfirmation: true, confirmed: true }),
			true
		);
		assert.equal(
			canSubmitDelete({ pending: true, requireConfirmation: true, confirmed: true }),
			false
		);
		assert.equal(
			canSubmitDelete({ pending: false, requireConfirmation: false, confirmed: false }),
			true
		);
	});

	it('serializes the optional checkbox value', () => {
		assert.equal(deleteCheckboxValue(true), 'true');
		assert.equal(deleteCheckboxValue(false), 'false');
	});
});
