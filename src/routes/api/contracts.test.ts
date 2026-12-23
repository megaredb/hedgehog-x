import { after, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from './test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

type Handler = (event: unknown) => Promise<Response> | Response;

describe('GET /health (real route handler)', () => {
	it('returns 503 JSON with no-store when the database check throws', async () => {
		const { db } = await import('$lib/server/db');
		const { GET } = await import('../health/+server');
		const executeMock = mock.method(db, 'execute', async () => {
			throw new Error('database is down');
		});
		try {
			const response = await (GET as unknown as Handler)({});
			assert.equal(response.status, 503);
			assert.equal(response.headers.get('cache-control'), 'no-store');
			assert.deepEqual(await response.json(), { status: 'error', database: 'unavailable' });
		} finally {
			executeMock.mock.restore();
		}
	});

	dbIt('returns 200 ok with no-store when SELECT 1 succeeds', async () => {
		const { GET } = await import('../health/+server');
		const response = await (GET as unknown as Handler)({});
		assert.equal(response.status, 200);
		assert.equal(response.headers.get('cache-control'), 'no-store');
		assert.deepEqual(await response.json(), { status: 'ok', database: 'ok' });
	});
});

describe('GET /sitemap.xml (real route handler + PostgreSQL)', () => {
	dbIt('emits public origin, published volumes only, and XML-escaped ids', async () => {
		const { db } = await import('$lib/server/db');
		const { books, volumes } = await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');
		const { publicOrigin } = await import('$lib/server/public-origin');
		const { GET } = await import('../sitemap.xml/+server');

		const suffix = randomUUID().slice(0, 8);
		const bookId = 'test-sitemap-' + suffix + '&x';
		const publishedVolumeId = 'test-sitemap-pub-' + suffix;
		const hiddenVolumeId = 'test-sitemap-hidden-' + suffix;
		const url = new URL('https://example.test/sitemap.xml');
		const origin = publicOrigin(url);

		try {
			await db.insert(books).values({ id: bookId, title: 'Sitemap Test Book' });
			await db.insert(volumes).values([
				{
					id: publishedVolumeId,
					bookId,
					volumeNumber: 1,
					title: 'Published volume',
					published: true
				},
				{
					id: hiddenVolumeId,
					bookId,
					volumeNumber: 2,
					title: 'Hidden volume',
					published: false
				}
			]);

			const response = await (GET as unknown as Handler)({ url });
			assert.equal(response.status, 200);
			assert.match(response.headers.get('content-type') ?? '', /application\/xml/);
			assert.equal(response.headers.get('cache-control'), 'public, max-age=3600');
			const body = await response.text();
			assert.ok(body.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
			assert.ok(body.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
			assert.ok(body.includes('<loc>' + origin + '/</loc>'));
			assert.ok(body.includes('<loc>' + origin + '/books</loc>'));

			const escapedBookId = bookId.replace('&', '&amp;');
			assert.ok(
				body.includes('<loc>' + origin + '/books/' + escapedBookId + '</loc>'),
				'book URL should be present and XML-escaped'
			);
			assert.ok(
				body.includes(
					'<loc>' + origin + '/books/' + escapedBookId + '/' + publishedVolumeId + '</loc>'
				),
				'published volume URL should be present'
			);
			assert.equal(
				body.includes(hiddenVolumeId),
				false,
				'unpublished volumes must not leak into the sitemap'
			);
			assert.equal(body.includes(bookId), false, 'raw ampersand must be escaped');
		} finally {
			await db.delete(books).where(eq(books.id, bookId));
		}
	});
});

describe('admin API guards (real route handlers)', () => {
	const localsFor = (role: 'user' | 'admin' | 'author' | null) =>
		({ user: role ? { id: 'contract-' + role, role } : null }) as never;

	it('guests and regular users get 404 from admin-only handlers', async () => {
		const { GET: listFiles } = await import('./admin/r2/files/+server');
		const { GET: scanOrphans } = await import('./admin/r2/orphans/+server');

		await assert.rejects(
			(async () =>
				listFiles({
					locals: localsFor(null),
					url: new URL('https://example.test/api/admin/r2/files')
				} as never))(),
			(error: unknown) => (error as { status?: number }).status === 404
		);
		await assert.rejects(
			(async () =>
				listFiles({
					locals: localsFor('user'),
					url: new URL('https://example.test/api/admin/r2/files')
				} as never))(),
			(error: unknown) => (error as { status?: number }).status === 404
		);
		await assert.rejects(
			(async () =>
				scanOrphans({
					locals: localsFor(null),
					url: new URL('https://example.test/api/admin/r2/orphans')
				} as never))(),
			(error: unknown) => (error as { status?: number }).status === 404
		);
		await assert.rejects(
			(async () =>
				scanOrphans({
					locals: localsFor('user'),
					url: new URL('https://example.test/api/admin/r2/orphans')
				} as never))(),
			(error: unknown) => (error as { status?: number }).status === 404
		);
	});
});

describe('admin-gated maintenance APIs hide unauthorized requests', () => {
	it('metrics returns 404 without admin session or valid token', async () => {
		const previous = process.env.METRICS_TOKEN;
		delete process.env.METRICS_TOKEN;
		try {
			const { GET } = await import('./metrics/+server');
			const response = await (GET as unknown as Handler)({
				locals: { user: null },
				request: new Request('https://example.test/api/metrics', {
					headers: { authorization: 'Bearer invalid-token' }
				})
			});
			assert.equal(response.status, 404);
			assert.equal(response.headers.get('cache-control'), 'private, no-store');
		} finally {
			if (previous === undefined) delete process.env.METRICS_TOKEN;
			else process.env.METRICS_TOKEN = previous;
		}
	});

	it('cron worker returns 404 without admin session or valid token', async () => {
		const previous = process.env.CRON_SECRET;
		delete process.env.CRON_SECRET;
		try {
			const { POST } = await import('./cron/worker/+server');
			const response = await (POST as unknown as Handler)({
				locals: { user: null },
				request: new Request('https://example.test/api/cron/worker', {
					method: 'POST',
					headers: { authorization: 'Bearer invalid-token' }
				})
			});
			assert.equal(response.status, 404);
			assert.equal(response.headers.get('cache-control'), 'private, no-store');
		} finally {
			if (previous === undefined) delete process.env.CRON_SECRET;
			else process.env.CRON_SECRET = previous;
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
