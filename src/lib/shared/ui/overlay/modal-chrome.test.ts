import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isModalDismissBlocked } from '$lib/shared/ui/overlay/modal-chrome';

describe('modal-chrome', () => {
	describe('isModalDismissBlocked', () => {
		it('allows dismissing a normal modal', () => {
			assert.equal(isModalDismissBlocked(true, false), false);
		});

		it('blocks dismissal for non-modal previews', () => {
			assert.equal(isModalDismissBlocked(false, false), true);
		});

		it('blocks dismissal while an action is pending', () => {
			assert.equal(isModalDismissBlocked(true, true), true);
		});

		it('blocks dismissal when the dialog is non-modal and pending', () => {
			assert.equal(isModalDismissBlocked(false, true), true);
		});
	});
});
