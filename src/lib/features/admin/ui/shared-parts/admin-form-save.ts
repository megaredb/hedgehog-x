/** Pure state helpers of the explicit-save admin form bar. */

export type AdminFormSaveState = 'saving' | 'dirty' | 'saved' | 'clean';

/** A pending submit wins over unsaved edits, then the saved flash, then clean. */
export function adminFormSaveState(input: {
	dirty: boolean;
	pending: boolean;
	justSaved?: boolean;
}): AdminFormSaveState {
	if (input.pending) return 'saving';
	if (input.dirty) return 'dirty';
	if (input.justSaved) return 'saved';
	return 'clean';
}

/** The bar is hidden only when asked to hide while there is nothing to save. */
export function adminFormSaveBarVisible(input: {
	dirty: boolean;
	pending: boolean;
	hideWhenClean?: boolean;
}): boolean {
	return !input.hideWhenClean || input.dirty || input.pending;
}

/** Submit is enabled only for unsaved edits and no request in flight. */
export function adminFormSaveEnabled(input: { dirty: boolean; pending: boolean }): boolean {
	return input.dirty && !input.pending;
}
