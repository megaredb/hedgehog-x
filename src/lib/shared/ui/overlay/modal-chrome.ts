/** Shared dialog chrome shared by BaseModal and ConfirmModal. */
export const MODAL_CONTENT_CLASS =
	'flex h-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] min-w-0 flex-col gap-4 overflow-hidden p-4 break-words sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:gap-6 sm:p-6';
export const MODAL_HEADER_CLASS = 'min-w-0 shrink-0 pr-8';
export const MODAL_BODY_CLASS =
	'modal-body -mx-2 -my-1 min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-2 py-1';
export const MODAL_FOOTER_CLASS = 'min-w-0 shrink-0 flex-wrap gap-2';

/**
 * A non-modal preview never dismisses on Escape/outside click; a dialog with a pending
 * action also stays open until the caller closes it explicitly.
 */
export function isModalDismissBlocked(modal: boolean, closeDisabled: boolean): boolean {
	return !modal || closeDisabled;
}
