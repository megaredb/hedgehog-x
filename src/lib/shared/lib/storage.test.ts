import test from 'node:test';
import assert from 'node:assert/strict';
import {
	readJsonStorage,
	readStorage,
	removeStorage,
	writeJsonStorage,
	writeStorage
} from '$lib/shared/lib/storage';

function installMemoryStorage() {
	const store = new Map<string, string>();
	const mock = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => {
			store.set(key, String(value));
		},
		removeItem: (key: string) => {
			store.delete(key);
		}
	};
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: mock
	});
	return () => {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else delete (globalThis as { localStorage?: unknown }).localStorage;
	};
}

test('storage helpers read, write, parse JSON, and fall back safely', () => {
	const restore = installMemoryStorage();
	try {
		assert.equal(readStorage('missing'), null);
		assert.equal(writeStorage('k', 'v'), true);
		assert.equal(readStorage('k'), 'v');
		assert.equal(removeStorage('k'), true);
		assert.equal(readStorage('k'), null);

		assert.equal(writeJsonStorage('obj', { a: 1 }), true);
		assert.deepEqual(readJsonStorage('obj', { a: 0 }), { a: 1 });

		writeStorage('broken', '{not-json');
		assert.deepEqual(readJsonStorage('broken', { ok: false }), { ok: false });
	} finally {
		restore();
	}
});
