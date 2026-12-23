import test from 'node:test';
import assert from 'node:assert/strict';
import { cachePage, PUBLIC_PAGE_CACHE } from '$lib/shared/lib/page-cache';

class MemoryCache {
	store = new Map<string, Response>();
	async match(url: string) {
		const stored = this.store.get(url);
		return stored ? stored.clone() : undefined;
	}
	async put(url: string, response: Response) {
		this.store.set(url, response.clone());
	}
	async keys() {
		return [...this.store.keys()].map((url) => ({ url }));
	}
	async delete(url: string) {
		return this.store.delete(url);
	}
}

test('cachePage does not write a stale warmup generation after await', async () => {
	const originalCaches = (globalThis as { caches?: unknown }).caches;
	const originalFetch = globalThis.fetch;
	const opened = new Map<string, MemoryCache>();
	(globalThis as { caches?: unknown }).caches = {
		open: async (name: string) => {
			if (!opened.has(name)) opened.set(name, new MemoryCache());
			return opened.get(name);
		},
		delete: async () => true
	};

	let cancelled = false;
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		const url = String(input);
		if (url.endsWith('__data.json')) {
			cancelled = true;
			return new Response(
				JSON.stringify({ type: 'data', nodes: [{ type: 'data', data: [{ user: 'A' }] }] }),
				{ status: 200, headers: { 'Content-Type': 'application/json' } }
			);
		}
		return new Response('<html><body>A</body></html>', {
			status: 200,
			headers: { 'Content-Type': 'text/html' }
		});
	}) as unknown as typeof fetch;

	try {
		const stored = await cachePage('/books', true, () => cancelled);
		assert.equal(stored, true);
		const pageCache = opened.get(PUBLIC_PAGE_CACHE);
		assert.ok(pageCache);
		assert.equal(pageCache.store.has('/books'), true);
		assert.equal(pageCache.store.has('/books/__data.json'), false);
	} finally {
		(globalThis as { caches?: unknown }).caches = originalCaches;
		globalThis.fetch = originalFetch;
	}
});
