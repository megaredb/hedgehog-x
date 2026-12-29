import { adminStrings } from '$lib/shared/constants';

export type AdminFormFeedbackKind = 'success' | 'error';

export interface AdminFormFeedback {
	kind: AdminFormFeedbackKind;
	text: string;
}

export interface AdminFormPayload {
	success?: boolean;
	error?: string;
	message?: string;
}

/**
 * Resolves the toast for an action result coming from a SvelteKit form action.
 * /admin/content handles its own inline feedback, so the layout stays silent there.
 */
export function adminFormFeedback(form: unknown, pathname: string): AdminFormFeedback | null {
	if (!form || typeof form !== 'object') return null;
	if (pathname.startsWith('/admin/content')) return null;
	const payload = form as AdminFormPayload;
	if (payload.error) return { kind: 'error', text: payload.error };
	if (payload.success) {
		return { kind: 'success', text: payload.message ?? adminStrings.savedToast };
	}
	return null;
}
