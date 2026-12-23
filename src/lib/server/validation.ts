import { error } from '@sveltejs/kit';
import type { z } from 'zod';
import { apiErrorBody, jsonError, type ApiErrorCode } from '$lib/server/http-json';
import { MAX_STATE_CHANGE_BYTES, readBoundedBytes } from '$lib/server/request-body';

export interface ParseJsonOptions {
	/** Hard body-size cap in bytes (actual bytes, not Content-Length). */
	maxBytes?: number;
}

export type ParseResult<T> =
	{ ok: true; data: T } | { ok: false; message: string; code: ApiErrorCode; response: Response };

/**
 * Parses a JSON request body (bounded, streamed) and validates it with a Zod
 * schema. Returns a typed discriminated union so JSON API routes can return
 * the shared `{ error, message, code }` envelope without duplicating boilerplate.
 */
export async function parseJsonBody<TSchema extends z.ZodType>(
	request: Request,
	schema: TSchema,
	fallbackError = 'Некорректные данные запроса',
	options: ParseJsonOptions = {}
): Promise<ParseResult<z.infer<TSchema>>> {
	const bounded = await readBoundedBytes(request, options.maxBytes ?? MAX_STATE_CHANGE_BYTES);
	if (!bounded.ok) {
		return {
			ok: false,
			message: 'Слишком большой запрос',
			code: 'payload_too_large',
			response: jsonError(413, 'payload_too_large', 'Слишком большой запрос')
		};
	}

	let raw: unknown;
	try {
		const text = new TextDecoder().decode(bounded.bytes);
		if (!text.trim()) throw new SyntaxError('Empty JSON body');
		raw = JSON.parse(text);
	} catch {
		return {
			ok: false,
			message: 'Некорректный JSON',
			code: 'invalid_json',
			response: jsonError(400, 'invalid_json', 'Некорректный JSON')
		};
	}

	const parsed = schema.safeParse(raw);
	if (!parsed.success) {
		const message = parsed.error.issues[0]?.message || fallbackError;
		return {
			ok: false,
			message,
			code: 'invalid_body',
			response: jsonError(400, 'invalid_body', message)
		};
	}

	return { ok: true, data: parsed.data };
}

/**
 * Variant for routes using SvelteKit `error(status, message)` exceptions. The
 * thrown HttpError carries the same envelope (`message`, `error`, `code`), so
 * clients reading `message` keep working and new callers can switch on `code`.
 */
export async function requireJsonBody<TSchema extends z.ZodType>(
	request: Request,
	schema: TSchema,
	fallbackError = 'Некорректные данные запроса',
	options: ParseJsonOptions = {}
): Promise<z.infer<TSchema>> {
	const result = await parseJsonBody(request, schema, fallbackError, options);
	if (!result.ok) {
		const status = result.response.status;
		// SvelteKit serialises `error(status, body)` objects as-is.
		throw error(status, apiErrorBody(result.code, result.message) as unknown as App.Error);
	}
	return result.data;
}
