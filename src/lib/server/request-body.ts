// Request-body limits shared by hooks and routes. Node's adapter streams the body,
// so enforcement must count actual bytes instead of trusting Content-Length
// (chunked and HTTP/2 requests can omit it or lie about it).
export const MAX_UPLOAD_REQUEST_BYTES = 520 * 1024 * 1024; // 500 MB audio + form overhead
export const MAX_PROFILE_REQUEST_BYTES = 16 * 1024 * 1024;
export const MAX_STATE_CHANGE_BYTES = 1024 * 1024;

/** Request paths allowed to send larger bodies (admin uploads, avatars, covers). */
export function requestBodyLimitForPath(pathname: string): number {
	if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
		return MAX_UPLOAD_REQUEST_BYTES;
	}
	if (pathname === '/api/user/profile' || pathname === '/broadcasts/new') {
		return MAX_PROFILE_REQUEST_BYTES;
	}
	return MAX_STATE_CHANGE_BYTES;
}

export class BodyTooLargeError extends Error {
	constructor(readonly maxBytes: number) {
		super('Payload Too Large');
		this.name = 'BodyTooLargeError';
	}
}

/** Parsed Content-Length when it is a valid non-negative number, otherwise null. */
export function declaredBodyBytes(request: Request): number | null {
	const raw = request.headers.get('content-length');
	if (!raw) return null;
	const value = Number(raw);
	return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Fast pre-check: a declared Content-Length already above the limit. */
export function exceedsBodyLimit(request: Request, maxBytes: number): boolean {
	const declared = declaredBodyBytes(request);
	return declared !== null && declared > maxBytes;
}

export type BoundedReadResult =
	{ ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false; reason: 'too_large' };

/** Reads the body streaming, aborting as soon as actual bytes exceed maxBytes. */
export async function readBoundedBytes(
	request: Request,
	maxBytes: number
): Promise<BoundedReadResult> {
	if (exceedsBodyLimit(request, maxBytes)) return { ok: false, reason: 'too_large' };
	const body = request.body;
	if (!body) return { ok: true, bytes: new Uint8Array(0) };
	const reader = body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (!value || value.byteLength === 0) continue;
			total += value.byteLength;
			if (total > maxBytes) {
				await reader.cancel().catch(() => {});
				return { ok: false, reason: 'too_large' };
			}
			chunks.push(value);
		}
	} finally {
		reader.releaseLock();
	}
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return { ok: true, bytes };
}

/** Reads the body as UTF-8 text with a real byte cap; null means too large. */
export async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
	const result = await readBoundedBytes(request, maxBytes);
	return result.ok ? new TextDecoder().decode(result.bytes) : null;
}

/** Rebuilds a request with a consumed body replaced by buffered bytes. */
export function requestWithBody(request: Request, bytes: Uint8Array<ArrayBuffer>): Request {
	const headers = new Headers(request.headers);
	// The buffered byte count is authoritative; drop a possibly stale header and
	// let the runtime derive it from the new body.
	headers.delete('content-length');
	return new Request(request, { headers, body: bytes });
}

export interface GuardedRequestBody {
	/** Replacement request whose body errors once actual bytes exceed the limit. */
	request: Request;
	/** True once a reader has pulled bytes past the limit. */
	exceeded(): boolean;
}

/**
 * Wraps a (potentially huge) request body in a counting stream without buffering
 * it, so multipart admin uploads stay streaming while chunked/HTTP2 bodies are
 * still capped. The caller must replace `event.request` and check `exceeded()`
 * after the handler ran, because the stream only fails when something reads it.
 */
export function guardRequestBody(
	request: Request,
	maxBytes: number,
	options: { onExceeded?: () => void } = {}
): GuardedRequestBody {
	const originalBody = request.body;
	if (!originalBody) return { request, exceeded: () => false };
	let exceeded = false;
	let total = 0;
	const reader = originalBody.getReader();
	const guardedBody = new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) {
						controller.close();
						return;
					}
					if (!value || value.byteLength === 0) continue;
					total += value.byteLength;
					if (total > maxBytes) {
						exceeded = true;
						options.onExceeded?.();
						await reader.cancel().catch(() => {});
						controller.error(new BodyTooLargeError(maxBytes));
						return;
					}
					controller.enqueue(value);
					return;
				}
			} catch (error) {
				controller.error(error);
			}
		},
		cancel(reason) {
			return reader.cancel(reason);
		}
	});
	const init: RequestInit & { duplex: 'half' } = { body: guardedBody, duplex: 'half' };
	const guarded = new Request(request, init);
	return { request: guarded, exceeded: () => exceeded };
}
