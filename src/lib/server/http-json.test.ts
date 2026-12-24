import test from 'node:test';
import assert from 'node:assert/strict';
import { apiErrorBody, jsonError } from '$lib/server/http-json';

test('apiErrorBody exposes code, message and the legacy error alias', () => {
	assert.deepEqual(apiErrorBody('invalid_json', 'Некорректный JSON'), {
		code: 'invalid_json',
		message: 'Некорректный JSON',
		error: 'Некорректный JSON'
	});
});

test('apiErrorBody preserves extra contract fields and a legacy machine error', () => {
	assert.deepEqual(
		apiErrorBody('muted', 'Вы ограничены', {
			legacyError: 'muted',
			extra: { mute: { untilEnd: true } }
		}),
		{
			mute: { untilEnd: true },
			code: 'muted',
			message: 'Вы ограничены',
			error: 'muted'
		}
	);
});

test('jsonError sets the status, envelope and private no-store by default', async () => {
	const response = jsonError(409, 'conflict', 'Такая ссылка уже существует');
	assert.equal(response.status, 409);
	assert.equal(response.headers.get('cache-control'), 'private, no-store');
	assert.deepEqual(await response.json(), {
		code: 'conflict',
		message: 'Такая ссылка уже существует',
		error: 'Такая ссылка уже существует'
	});
});

test('jsonError keeps caller headers such as Retry-After', async () => {
	const response = jsonError(429, 'rate_limited', 'Подождите', {
		legacyError: 'rate_limited',
		headers: { 'Retry-After': '10' }
	});
	assert.equal(response.status, 429);
	assert.equal(response.headers.get('retry-after'), '10');
	const body = (await response.json()) as Record<string, unknown>;
	assert.equal(body.error, 'rate_limited');
	assert.equal(body.message, 'Подождите');
	assert.equal(body.code, 'rate_limited');
});
