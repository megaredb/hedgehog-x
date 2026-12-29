import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseNotificationReadRequest } from '$lib/entities/notification/read-request';

describe('notification read request', () => {
	it('requires an explicit selection or explicit all flag', () => {
		assert.deepEqual(parseNotificationReadRequest({}), {
			ok: false,
			error: 'Укажите ids или all: true'
		});
		assert.deepEqual(parseNotificationReadRequest({ ids: [] }), {
			ok: false,
			error: 'Список уведомлений не должен быть пустым'
		});
		assert.deepEqual(parseNotificationReadRequest({ all: true }), {
			ok: true,
			request: { all: true }
		});
		assert.deepEqual(parseNotificationReadRequest({ all: false }), {
			ok: false,
			error: 'Поле all должно быть true'
		});
	});

	it('accepts a bounded list of ids and removes duplicates', () => {
		assert.deepEqual(parseNotificationReadRequest({ ids: ['a', 'b', 'a'] }), {
			ok: true,
			request: { ids: ['a', 'b'] }
		});
	});

	it('rejects ambiguous, malformed, or oversized payloads', () => {
		assert.equal(parseNotificationReadRequest(null).ok, false);
		assert.equal(parseNotificationReadRequest([]).ok, false);
		assert.equal(parseNotificationReadRequest({ all: true, ids: ['a'] }).ok, false);
		assert.equal(parseNotificationReadRequest({ ids: 'a' }).ok, false);
		assert.equal(parseNotificationReadRequest({ ids: [1] }).ok, false);
		assert.equal(parseNotificationReadRequest({ ids: [''] }).ok, false);
		assert.equal(parseNotificationReadRequest({ ids: ['x'.repeat(37)] }).ok, false);
		assert.equal(
			parseNotificationReadRequest({ ids: Array.from({ length: 101 }, (_, i) => String(i)) }).ok,
			false
		);
		assert.equal(
			parseNotificationReadRequest({ ids: Array.from({ length: 100 }, (_, i) => String(i)) }).ok,
			true
		);
	});
});
