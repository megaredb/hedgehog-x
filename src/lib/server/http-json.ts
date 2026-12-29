import { json } from '@sveltejs/kit';

/** Stable machine-readable codes for the shared API error envelope. */
export type ApiErrorCode =
	| 'invalid_json'
	| 'invalid_body'
	| 'payload_too_large'
	| 'invalid_fields'
	| 'unauthorized'
	| 'forbidden'
	| 'not_found'
	| 'conflict'
	| 'rate_limited'
	| (string & {});

/**
 * Unified API error envelope. The HTTP status carries the error class; `code` is
 * the stable machine-readable reason, `message` is the human-readable text.
 * `error` is a legacy alias of `message` kept for existing JSON clients, and can
 * be overridden for routes where clients already use it as a machine code
 * (e.g. `{ error: 'muted' }`).
 */
export interface ApiErrorBody {
	code: string;
	message: string;
	error: string;
	[key: string]: unknown;
}

export interface ApiErrorOptions {
	headers?: HeadersInit;
	/** Extra contract fields merged into the envelope (`mute`, `retryAfterSeconds`, ...). */
	extra?: Record<string, unknown>;
	/** Legacy `error` value when an existing client expects a machine code there. */
	legacyError?: string;
}

/** Builds the shared error body without serialising it (used for thrown HttpErrors too). */
export function apiErrorBody(
	code: ApiErrorCode,
	message: string,
	options: Pick<ApiErrorOptions, 'extra' | 'legacyError'> = {}
): ApiErrorBody {
	return {
		...options.extra,
		code,
		message,
		error: options.legacyError ?? message
	};
}

/**
 * Single response helper for API errors. Defaults to `private, no-store` so
 * error envelopes (which can echo validation details) are never shared by caches.
 */
export function jsonError(
	status: number,
	code: ApiErrorCode,
	message: string,
	options: ApiErrorOptions = {}
): Response {
	return json(apiErrorBody(code, message, options), {
		status,
		headers: { 'cache-control': 'private, no-store', ...headersToObject(options.headers) }
	});
}

function headersToObject(headers: HeadersInit | undefined): Record<string, string> {
	if (!headers) return {};
	return Object.fromEntries(new Headers(headers).entries());
}
