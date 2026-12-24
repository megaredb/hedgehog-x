/** Pure state helpers of the shared delete confirmation form. */
import { adminStrings } from '$lib/shared/constants';

export type DeleteResultOutcome = 'deleted' | 'failed' | 'error';

/** Maps a SvelteKit form result type to the ConfirmDeleteForm branch. */
export function deleteResultOutcome(type: string): DeleteResultOutcome {
	if (type === 'success') return 'deleted';
	if (type === 'failure') return 'failed';
	return 'error';
}

/** The error text of a failed delete action with the shared fallback. */
export function deleteFailureMessage(data: unknown): string {
	const error = data && typeof data === 'object' ? (data as { error?: unknown }).error : undefined;
	return typeof error === 'string' ? error : adminStrings.deleteRecordFailed;
}

/** The confirm button waits for the explicit "I understand" checkbox. */
export function deleteConfirmBlocked(requireConfirmation: boolean, confirmed: boolean): boolean {
	return requireConfirmation && !confirmed;
}

/** Submission is impossible while a delete is in flight or confirmation is unticked. */
export function canSubmitDelete(input: {
	pending: boolean;
	requireConfirmation: boolean;
	confirmed: boolean;
}): boolean {
	return !input.pending && !deleteConfirmBlocked(input.requireConfirmation, input.confirmed);
}

/** Hidden form field value of an optional delete checkbox. */
export function deleteCheckboxValue(checked: boolean): string {
	return checked ? 'true' : 'false';
}
