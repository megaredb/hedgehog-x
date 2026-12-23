import { test, expect } from '@playwright/test';

/**
 * Server-contract smoke tests that go through real HTTP (no route mocking):
 * health check, sitemap, Books API conditional GET and guest auth on sync.
 */
test.describe('серверные контракты: health, sitemap, Books ETag, sync auth', () => {
	test('GET /health отдаёт 200 ok с no-store', async ({ request }) => {
		const response = await request.get('/health');
		expect(response.status()).toBe(200);
		expect(response.headers()['cache-control']).toBe('no-store');
		expect(await response.json()).toEqual({ status: 'ok', database: 'ok' });
	});

	test('GET /sitemap.xml отдаёт валидный XML с публичными URL', async ({ request }) => {
		const response = await request.get('/sitemap.xml');
		expect(response.status()).toBe(200);
		expect(response.headers()['content-type']).toContain('application/xml');
		expect(response.headers()['cache-control']).toBe('public, max-age=3600');
		const body = await response.text();
		expect(body.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
		expect(body).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
		expect(body).toContain('</urlset>');

		const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
		expect(locs.length).toBeGreaterThanOrEqual(2);
		for (const loc of locs) {
			expect(() => new URL(loc)).not.toThrow();
		}
		expect(locs.some((loc) => loc.endsWith('/'))).toBe(true);
		expect(locs.some((loc) => loc.endsWith('/books'))).toBe(true);
		expect(locs.some((loc) => /\/books\/[^/]+\/[^/]+$/.test(loc))).toBe(true);
	});

	test('Books API: GET -> If-None-Match 304 -> чужой ETag 200', async ({ request }) => {
		const sitemap = await request.get('/sitemap.xml');
		expect(sitemap.status()).toBe(200);
		const sitemapBody = await sitemap.text();
		const bookId = [...sitemapBody.matchAll(/<loc>[^<]*\/books\/([^/<]+)<\/loc>/g)]
			.map((match) => decodeURIComponent(match[1]))
			.find(Boolean);
		expect(bookId, 'в sitemap должна быть хотя бы одна книга').toBeTruthy();

		const first = await request.get('/api/books/' + encodeURIComponent(bookId!));
		expect(first.status()).toBe(200);
		const etag = first.headers()['etag'];
		expect(etag).toMatch(/^W\/"[a-f0-9]{40}"$/);
		expect(first.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');

		const notModified = await request.get('/api/books/' + encodeURIComponent(bookId!), {
			headers: { 'if-none-match': etag }
		});
		expect(notModified.status()).toBe(304);
		expect(await notModified.text()).toBe('');
		expect(notModified.headers()['etag']).toBe(etag);

		const stale = await request.get('/api/books/' + encodeURIComponent(bookId!), {
			headers: { 'if-none-match': 'W/"stale-etag"' }
		});
		expect(stale.status()).toBe(200);
		expect(stale.headers()['etag']).toBe(etag);
		expect((await stale.json()).id).toBe(bookId);
	});

	test('sync API без сессии отвечает 401 на GET и POST', async ({ request }) => {
		const get = await request.get('/api/user/sync');
		expect(get.status()).toBe(401);
		expect(await get.json()).toEqual({ error: 'Unauthorized' });

		const post = await request.post('/api/user/sync', {
			data: { progressUpdates: [{ chapterId: 'x', progressSeconds: 1 }] }
		});
		expect(post.status()).toBe(401);
		expect(await post.json()).toEqual({ error: 'Unauthorized' });
	});
});
