export type PasskeyFailureFlow = 'sign-in' | 'add';
export type PasskeyFailureStage = 'options' | 'webauthn' | 'verify' | 'unknown';

export interface PasskeyErrorDetails {
	name: string;
	code: string;
	message: string;
	stack: string | null;
}

function getStringField(value: unknown, key: string): string {
	if (!value || typeof value !== 'object' || !(key in value)) return '';
	const field = (value as Record<string, unknown>)[key];
	return typeof field === 'string' ? field : '';
}

/** Extracts WebAuthn/DOM error details without assuming a particular constructor. */
export function getPasskeyErrorDetails(error: unknown): PasskeyErrorDetails {
	const name = error instanceof Error ? error.name : getStringField(error, 'name');
	const message = error instanceof Error ? error.message : getStringField(error, 'message');
	const code = getStringField(error, 'code');
	const stack = error instanceof Error && error.stack ? error.stack : null;
	return { name: name || 'Error', code, message: message || String(error ?? ''), stack };
}

/**
 * Reports a passkey failure through the existing client-error channel.
 * Errors handled in a component's catch block do not reach window.onerror,
 * so without this explicit report admins never see why WebAuthn failed.
 */
export function reportPasskeyFailure(
	flow: PasskeyFailureFlow,
	stage: PasskeyFailureStage,
	error: unknown,
	context?: string
): void {
	if (typeof window === 'undefined') return;
	const info = getPasskeyErrorDetails(error);
	const headline = [
		`Passkey ${flow} failed at ${stage}`,
		info.name,
		info.code ? `[${info.code}]` : '',
		info.message
	]
		.filter(Boolean)
		.join(' ')
		.slice(0, 1500);
	const detail = [info.stack, context].filter(Boolean).join('\n').slice(0, 4000);
	try {
		void fetch('/api/client-errors', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				message: headline,
				stack: detail || null,
				route: window.location.pathname,
				url: window.location.href,
				status: 500
			}),
			keepalive: true
		}).catch(() => {});
	} catch {
		// Diagnostic reporting must never affect the auth flow.
	}
}
