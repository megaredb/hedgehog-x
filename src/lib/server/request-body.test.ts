import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	BodyTooLargeError,
	declaredBodyBytes,
	exceedsBodyLimit,
	guardRequestBody,
	MAX_PROFILE_REQUEST_BYTES,
	MAX_STATE_CHANGE_BYTES,
	MAX_UPLOAD_REQUEST_BYTES,
	readBoundedBytes,
	readBoundedText,
	requestBodyLimitForPath,
	requestWithBody
} from '$lib/server/request-body';

/** POST request with a streaming body and no Content-Length header. */
function streamedRequest(
	body: string | Array<string | Uint8Array>,
	headers: Record<string, string> = {}
): Request {
	const parts = typeof body === 'string' ? [body] : body;
	const chunks = parts.map((part) =>
		typeof part === 'string' ? new TextEncoder().encode(part) : part.slice()
	);
	let index = 0;
	const stream = new ReadableStream<Uint8Array>({
		pull(controller) {
			if (index >= chunks.length) {
				controller.close();
				return;
			}
			controller.enqueue(chunks[index++]!);
		}
	});
	return new Request('http://localhost/api/test', {
		method: 'POST',
		headers,
		body: stream,
		duplex: 'half'
	} as RequestInit);
}

describe('request body limits', () => {
	it('maps paths to their existing body budgets', () => {
		assert.equal(requestBodyLimitForPath('/admin/content'), MAX_UPLOAD_REQUEST_BYTES);
		assert.equal(requestBodyLimitForPath('/api/admin/r2/upload'), MAX_UPLOAD_REQUEST_BYTES);
		assert.equal(requestBodyLimitForPath('/api/user/profile'), MAX_PROFILE_REQUEST_BYTES);
		assert.equal(requestBodyLimitForPath('/broadcasts'), MAX_PROFILE_REQUEST_BYTES);
		assert.equal(requestBodyLimitForPath('/broadcasts/new'), MAX_STATE_CHANGE_BYTES);
		assert.equal(requestBodyLimitForPath('/api/broadcasts/b1/reactions'), MAX_STATE_CHANGE_BYTES);
	});

	it('counts real bytes when Content-Length is absent (chunked / HTTP2)', async () => {
		const request = streamedRequest('hello');
		assert.equal(request.headers.get('content-length'), null);
		assert.equal(exceedsBodyLimit(request, 5), false);
		const ok = await readBoundedBytes(request, 5);
		assert.equal(ok.ok, true);
		assert.equal(ok.ok && new TextDecoder().decode(ok.bytes), 'hello');
	});

	it('rejects streamed bodies over the cap without Content-Length', async () => {
		const chunked = streamedRequest(['1234', '56789']);
		assert.equal(chunked.headers.get('content-length'), null);
		const result = await readBoundedBytes(chunked, 8);
		assert.deepEqual(result, { ok: false, reason: 'too_large' });
		assert.equal(await readBoundedText(streamedRequest('123456789'), 8), null);
		assert.equal(await readBoundedText(streamedRequest('12345678'), 8), '12345678');
	});

	it('rejects declared oversize quickly and still catches a smaller lie', async () => {
		const declared = streamedRequest('x', { 'content-length': '100' });
		assert.equal(declaredBodyBytes(declared), 100);
		assert.equal(exceedsBodyLimit(declared, 10), true);
		const result = await readBoundedBytes(declared, 10);
		assert.equal(result.ok, false);
		// Header claimed 2 bytes but the streamed body actually had 9.
		const liar = streamedRequest('123456789', { 'content-length': '2' });
		assert.equal(exceedsBodyLimit(liar, 8), false);
		assert.deepEqual(await readBoundedBytes(liar, 8), { ok: false, reason: 'too_large' });
	});

	it('rebuilds a request with consumed body bytes (JSON intact)', async () => {
		const original = streamedRequest('{"a":1}', { 'content-type': 'application/json' });
		const read = await readBoundedBytes(original, 1024);
		assert.equal(read.ok, true);
		const rebuilt = requestWithBody(original, read.ok ? read.bytes : new Uint8Array());
		assert.deepEqual(await rebuilt.json(), { a: 1 });
		assert.equal(rebuilt.headers.get('content-type'), 'application/json');
		assert.equal(rebuilt.headers.get('content-length'), null);
	});

	it('preserves admin multipart uploads through the bound and rebuild', async () => {
		const form = new FormData();
		form.append('title', 'Лекция');
		form.append(
			'file',
			new File([new Uint8Array(64).fill(7)], 'audio.mp3', { type: 'audio/mpeg' })
		);
		const upload = new Request('http://localhost/admin/content', { method: 'POST', body: form });
		const bounded = await readBoundedBytes(upload, 4096);
		assert.equal(bounded.ok, true);
		const rebuilt = requestWithBody(upload, bounded.ok ? bounded.bytes : new Uint8Array());
		const parsed = await rebuilt.formData();
		assert.equal(parsed.get('title'), 'Лекция');
		const file = parsed.get('file');
		assert.equal(file instanceof File, true);
		assert.equal((file as File).size, 64);
		assert.equal((file as File).type, 'audio/mpeg');
	});

	it('guards a streaming admin body and flags over-limit reads', async () => {
		const within = guardRequestBody(streamedRequest('12345'), 5);
		assert.equal(await within.request.text(), '12345');
		assert.equal(within.exceeded(), false);

		const over = guardRequestBody(streamedRequest(['1234', '5678']), 6);
		await assert.rejects(over.request.text(), (error: unknown) => {
			assert.equal(error instanceof BodyTooLargeError, true);
			assert.equal((error as BodyTooLargeError).maxBytes, 6);
			return true;
		});
		assert.equal(over.exceeded(), true);

		const noBody = guardRequestBody(new Request('http://localhost/api/test'), 1);
		assert.equal(noBody.exceeded(), false);
	});
});
