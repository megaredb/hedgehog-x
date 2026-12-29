import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	adminFormSaveBarVisible,
	adminFormSaveEnabled,
	adminFormSaveState
} from './admin-form-save';

describe('admin form save state', () => {
	it('gives a pending submit priority over unsaved edits', () => {
		assert.equal(adminFormSaveState({ pending: true, dirty: true, justSaved: true }), 'saving');
		assert.equal(adminFormSaveState({ pending: true, dirty: false }), 'saving');
	});

	it('shows unsaved edits before the saved flash', () => {
		assert.equal(adminFormSaveState({ pending: false, dirty: true, justSaved: true }), 'dirty');
		assert.equal(adminFormSaveState({ pending: false, dirty: true }), 'dirty');
	});

	it('falls back to the saved flash and then clean', () => {
		assert.equal(adminFormSaveState({ pending: false, dirty: false, justSaved: true }), 'saved');
		assert.equal(adminFormSaveState({ pending: false, dirty: false }), 'clean');
		assert.equal(adminFormSaveState({ pending: false, dirty: false, justSaved: false }), 'clean');
	});
});

describe('admin form save bar visibility', () => {
	it('is always visible without hideWhenClean', () => {
		assert.equal(adminFormSaveBarVisible({ dirty: false, pending: false }), true);
		assert.equal(
			adminFormSaveBarVisible({ dirty: false, pending: false, hideWhenClean: false }),
			true
		);
	});

	it('stays visible while dirty or pending when hideWhenClean is set', () => {
		assert.equal(
			adminFormSaveBarVisible({ dirty: false, pending: false, hideWhenClean: true }),
			false
		);
		assert.equal(
			adminFormSaveBarVisible({ dirty: true, pending: false, hideWhenClean: true }),
			true
		);
		assert.equal(
			adminFormSaveBarVisible({ dirty: false, pending: true, hideWhenClean: true }),
			true
		);
	});
});

describe('admin form save submit', () => {
	it('requires unsaved edits and no request in flight', () => {
		assert.equal(adminFormSaveEnabled({ dirty: true, pending: false }), true);
		assert.equal(adminFormSaveEnabled({ dirty: true, pending: true }), false);
		assert.equal(adminFormSaveEnabled({ dirty: false, pending: false }), false);
	});
});
