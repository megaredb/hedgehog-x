import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { sendListenHeartbeat } from '$lib/features/client/analytics';

describe('sendListenHeartbeat keepalive option', () => {
	const originalFetch = globalThis.fetch;
	const originalWindow = (globalThis as { window?: unknown }).window;

	afterEach(() => {
		globalThis.fetch = originalFetch;
		(globalThis as { window?: unknown }).window = originalWindow;
	});

	it('passes keepalive to fetch only when requested', async () => {
		(globalThis as { window?: unknown }).window = {};
		const options: RequestInit[] = [];
		globalThis.fetch = (async (_url: string, init: RequestInit) => {
			options.push(init);
			return { ok: true, status: 200 } as Response;
		}) as unknown as typeof fetch;

		await sendListenHeartbeat({ chapterId: 'c1', listenedSeconds: 5 }, { keepalive: true });
		await sendListenHeartbeat({ chapterId: 'c1', listenedSeconds: 5 });

		assert.equal(options[0]?.keepalive, true);
		assert.equal(options[1]?.keepalive, undefined);
	});
});
