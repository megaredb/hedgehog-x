import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { parseJsonBody } from '$lib/server/validation';

const sampleSchema = z.object({
	name: z.string().trim().min(1, 'Укажите имя'),
	count: z.number().int().min(0)
});

test('parseJsonBody parses and validates valid JSON', async () => {
	const req = new Request('http://localhost/test', {
		method: 'POST',
		body: JSON.stringify({ name: '  Alice  ', count: 3 })
	});
	const res = await parseJsonBody(req, sampleSchema);
	assert.equal(res.ok, true);
	if (res.ok) {
		assert.deepEqual(res.data, { name: 'Alice', count: 3 });
	}
});

test('parseJsonBody returns 400 on malformed JSON', async () => {
	const req = new Request('http://localhost/test', {
		method: 'POST',
		body: '{broken'
	});
	const res = await parseJsonBody(req, sampleSchema);
	assert.equal(res.ok, false);
	if (!res.ok) {
		assert.equal(res.response.status, 400);
		assert.equal(res.message, 'Некорректный JSON');
	}
});

test('parseJsonBody returns first Zod issue message on validation error', async () => {
	const req = new Request('http://localhost/test', {
		method: 'POST',
		body: JSON.stringify({ name: '   ', count: 1 })
	});
	const res = await parseJsonBody(req, sampleSchema);
	assert.equal(res.ok, false);
	if (!res.ok) {
		assert.equal(res.response.status, 400);
		assert.equal(res.message, 'Укажите имя');
	}
});

test('parseJsonBody accepts omitted nullish-transformed fields', async () => {
	const optionalTrimmed = (max: number) =>
		z
			.string()
			.nullish()
			.transform((v) => {
				if (typeof v !== 'string') return null;
				const trimmed = v.trim();
				return trimmed ? trimmed.slice(0, max) : null;
			})
			.optional()
			.transform((v) => v ?? null);

	const schema = z.object({
		title: z.string().trim().min(1),
		note: optionalTrimmed(300),
		targetMomentId: optionalTrimmed(128)
	});

	const req = new Request('http://localhost/test', {
		method: 'POST',
		body: JSON.stringify({ title: 'Moment', note: null })
	});
	const res = await parseJsonBody(req, schema);
	assert.equal(res.ok, true);
	if (res.ok) {
		assert.deepEqual(res.data, { title: 'Moment', note: null, targetMomentId: null });
	}
});
