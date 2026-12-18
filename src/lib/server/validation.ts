import { error, json } from '@sveltejs/kit';
import type { z } from 'zod';

export type ParseResult<T> =
	{ ok: true; data: T } | { ok: false; message: string; response: Response };

/**
 * Parses a JSON request body and validates it with a Zod schema.
 * Returns a typed discriminated union so JSON API routes can return
 * a consistent 400 response without duplicating try/catch boilerplate.
 */
export async function parseJsonBody<TSchema extends z.ZodType>(
	request: Request,
	schema: TSchema,
	fallbackError = 'Некорректные данные запроса'
): Promise<ParseResult<z.infer<TSchema>>> {
	let raw: unknown;
	try {
		raw = await request.json();
	} catch {
		return {
			ok: false,
			message: 'Некорректный JSON',
			response: json({ error: 'Некорректный JSON' }, { status: 400 })
		};
	}

	const parsed = schema.safeParse(raw);
	if (!parsed.success) {
		const message = parsed.error.issues[0]?.message || fallbackError;
		return {
			ok: false,
			message,
			response: json({ error: message }, { status: 400 })
		};
	}

	return { ok: true, data: parsed.data };
}

/**
 * Variant for routes using SvelteKit `error(400, message)` exceptions.
 */
export async function requireJsonBody<TSchema extends z.ZodType>(
	request: Request,
	schema: TSchema,
	fallbackError = 'Некорректные данные запроса'
): Promise<z.infer<TSchema>> {
	const result = await parseJsonBody(request, schema, fallbackError);
	if (!result.ok) {
		throw error(400, result.message);
	}
	return result.data;
}
