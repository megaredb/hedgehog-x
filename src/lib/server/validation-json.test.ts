import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { MAX_STATE_CHANGE_BYTES } from '$lib/server/request-body';
import { parseJsonBody, requireJsonBody } from '$lib/server/validation';

const schema = z.object({ name: z.string().trim().min(1, 'Укажите имя') });

function post(body: BodyInit | undefined, headers?: Record<string, string>): Request {
	return new Request('http://localhost/api/test', {
		method: 'POST',
		headers: { 'content-type': 'application/json', ...headers },
		body
	});
}

test('parseJsonBody failure response uses the unified envelope', async () => {
	const res = await parseJsonBody(post('{broken'), schema);
	assert.equal(res.ok, false);
	if (res.ok) return;
	assert.equal(res.code, 'invalid_json');
	assert.equal(res.message, 'Некорректный JSON');
	assert.equal(res.response.status, 400);
	assert.equal(res.response.headers.get('cache-control'), 'private, no-store');
	assert.deepEqual(await res.response.json(), {
		code: 'invalid_json',
		message: 'Некорректный JSON',
		error: 'Некорректный JSON'
	});
});

test('parseJsonBody rejects an empty body and zod failures with codes', async () => {
	const empty = await parseJsonBody(post(''), schema);
	assert.equal(empty.ok, false);
	if (!empty.ok) assert.equal(empty.code, 'invalid_json');

	const invalid = await parseJsonBody(post(JSON.stringify({ name: '   ' })), schema);
	assert.equal(invalid.ok, false);
	if (invalid.ok) return;
	assert.equal(invalid.code, 'invalid_body');
	assert.equal(invalid.response.status, 400);
	assert.deepEqual(await invalid.response.json(), {
		code: 'invalid_body',
		message: 'Укажите имя',
		error: 'Укажите имя'
	});
});

test('parseJsonBody enforces real byte limits, not only Content-Length', async () => {
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(new TextEncoder().encode('{"name":"'));
			controller.enqueue(new TextEncoder().encode('x'.repeat(64) + '"}'));
			controller.close();
		}
	});
	const request = new Request('http://localhost/api/test', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: stream,
		duplex: 'half'
	} as RequestInit);
	const res = await parseJsonBody(request, schema, undefined, { maxBytes: 32 });
	assert.equal(res.ok, false);
	if (res.ok) return;
	assert.equal(res.code, 'payload_too_large');
	assert.equal(res.response.status, 413);
	assert.deepEqual(await res.response.json(), {
		code: 'payload_too_large',
		message: 'Слишком большой запрос',
		error: 'Слишком большой запрос'
	});
});

test('parseJsonBody defaults to the shared state-change byte cap', async () => {
	const big = '{"name":"' + 'x'.repeat(MAX_STATE_CHANGE_BYTES) + '"}';
	const res = await parseJsonBody(post(big), schema);
	assert.equal(res.ok, false);
	if (!res.ok) assert.equal(res.code, 'payload_too_large');
});

test('requireJsonBody throws the same envelope as a SvelteKit HttpError', async () => {
	await assert.rejects(
		() => requireJsonBody(post('{broken'), schema),
		(error: { status?: number; body?: Record<string, unknown> }) => {
			assert.equal(error.status, 400);
			assert.deepEqual(error.body, {
				code: 'invalid_json',
				message: 'Некорректный JSON',
				error: 'Некорректный JSON'
			});
			return true;
		}
	);
});

test('requireJsonBody returns parsed data and surfaces the payload limit status', async () => {
	const ok = await requireJsonBody(post(JSON.stringify({ name: ' Alice ' })), schema);
	assert.deepEqual(ok, { name: 'Alice' });
	await assert.rejects(
		() => requireJsonBody(post('x'.repeat(64)), schema, undefined, { maxBytes: 16 }),
		(error: { status?: number; body?: Record<string, unknown> }) => {
			assert.equal(error.status, 413);
			assert.equal(error.body?.code, 'payload_too_large');
			return true;
		}
	);
});
