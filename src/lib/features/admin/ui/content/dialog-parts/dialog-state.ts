export interface DialogSaveResult {
	type?: string;
	data?: unknown;
}

export interface DialogSaveOutcomeOptions {
	idKey: string;
	fallbackId?: string;
	fallbackError: string;
	retryError: string;
}

export type DialogSaveOutcome =
	| { kind: 'success'; id: string }
	| { kind: 'failure'; message: string }
	| { kind: 'retry'; message: string };

/** A dialog closing guard is active only while an edited form is dirty and not submitting. */
export function shouldConfirmDialogDiscard(
	editing: boolean,
	dirty: boolean,
	pending: boolean
): boolean {
	return editing && dirty && !pending;
}

function resultRecord(data: unknown): Record<string, unknown> | null {
	return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;
}

/** Maps a SvelteKit form action result to the dialog-specific id and error strings. */
export function resolveDialogSaveOutcome(
	result: DialogSaveResult,
	options: DialogSaveOutcomeOptions
): DialogSaveOutcome {
	const data = resultRecord(result.data);
	if (result.type === 'success') {
		const value = data?.[options.idKey];
		return {
			kind: 'success',
			id: typeof value === 'string' ? value : (options.fallbackId ?? '')
		};
	}
	if (result.type === 'failure') {
		const value = data?.error;
		return {
			kind: 'failure',
			message: typeof value === 'string' ? value : options.fallbackError
		};
	}
	return { kind: 'retry', message: options.retryError };
}
