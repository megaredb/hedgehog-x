import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { BOOKS_CACHE_CONTROL, computeBooksEtag, createBooksConditionalResponse } from './_lib/etag';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

describe('Books API ETag helper', () => {
	it('derives a weak quoted SHA-1 validator from the exact response body', () => {
		const body = JSON.stringify({ id: 'book-1', volumes: [] });
		const etag = computeBooksEtag(body);
		assert.match(etag, /^W\/"[a-f0-9]{40}"$/);
		assert.equal(etag, computeBooksEtag(body));
		const response = createBooksConditionalResponse(
			body,
			new Request('https://example.test/api/books')
		);
		assert.equal(response.status, 200);
		assert.equal(response.headers.get('etag'), etag);
		assert.equal(response.headers.get('content-type'), 'application/json');
		assert.equal(response.headers.get('cache-control'), BOOKS_CACHE_CONTROL);
	});

	it('returns 304 only when If-None-Match matches the current body ETag', async () => {
		const body = JSON.stringify({ likesCount: 0 });
		const etag = computeBooksEtag(body);

		const notModified = createBooksConditionalResponse(
			body,
			new Request('https://example.test/api/books', { headers: { 'if-none-match': etag } })
		);
		assert.equal(notModified.status, 304);
		assert.equal(notModified.headers.get('etag'), etag);
		assert.equal(notModified.headers.get('cache-control'), BOOKS_CACHE_CONTROL);
		assert.equal(await notModified.text(), '');

		const changedBody = JSON.stringify({ likesCount: 1 });
		const changed = createBooksConditionalResponse(
			changedBody,
			new Request('https://example.test/api/books', { headers: { 'if-none-match': etag } })
		);
		assert.equal(changed.status, 200);
		assert.notEqual(changed.headers.get('etag'), etag);
		assert.equal(changed.headers.get('etag'), computeBooksEtag(changedBody));
		assert.equal(await changed.text(), changedBody);
	});
});

describe('GET /api/books/[bookId] (real route handler + PostgreSQL)', () => {
	dbIt('GET -> If-None-Match 304 -> new like -> 200 with a new ETag and payload', async () => {
		const { db } = await import('$lib/server/db');
		const { books, volumes, chapters, chapterLikes } = await import('$lib/server/db/schema');
		const { user } = await import('$lib/server/db/auth.schema');
		const { eq } = await import('drizzle-orm');
		const { GET } = await import('./[bookId]/+server');

		const suffix = randomUUID().slice(0, 8);
		const bookId = 'test-etag-book-' + suffix;
		const volumeId = 'test-etag-volume-' + suffix;
		const chapterId = 'test-etag-chapter-' + suffix;
		const userId = 'test-etag-user-' + suffix;

		const callGet = (ifNoneMatch?: string) =>
			GET({
				params: { bookId },
				request: new Request('https://example.test/api/books/' + bookId, {
					headers: ifNoneMatch ? { 'if-none-match': ifNoneMatch } : undefined
				})
			} as Parameters<typeof GET>[0]);

		try {
			await db.insert(user).values({
				id: userId,
				name: 'ETag Test User',
				email: userId + '@example.test',
				emailVerified: true
			});
			await db.insert(books).values({ id: bookId, title: 'ETag Test Book' });
			await db.insert(volumes).values({
				id: volumeId,
				bookId,
				volumeNumber: 1,
				title: 'ETag Test Volume'
			});
			await db.insert(chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'ETag Test Chapter',
				audioUrl: 'https://example.test/audio/test.mp3',
				durationSeconds: 60,
				published: true
			});

			const first = await callGet();
			assert.equal(first.status, 200);
			const firstBody = await first.text();
			const firstEtag = first.headers.get('etag');
			assert.ok(firstEtag);
			assert.equal(firstEtag, computeBooksEtag(firstBody));
			assert.equal(first.headers.get('cache-control'), BOOKS_CACHE_CONTROL);
			const firstJson = JSON.parse(firstBody);
			assert.equal(firstJson.id, bookId);
			assert.equal(firstJson.volumes.length, 1);
			assert.equal(firstJson.volumes[0].chapters[0].likesCount, 0);
			assert.deepEqual(firstJson.chapterVersionLikes, []);

			const notModified = await callGet(firstEtag);
			assert.equal(notModified.status, 304);
			assert.equal(await notModified.text(), '');
			assert.equal(notModified.headers.get('etag'), firstEtag);

			await db.insert(chapterLikes).values({ userId, chapterId, versionId: 'default' });

			const afterLike = await callGet(firstEtag);
			assert.equal(afterLike.status, 200);
			const afterBody = await afterLike.text();
			const afterEtag = afterLike.headers.get('etag');
			assert.ok(afterEtag);
			assert.notEqual(afterEtag, firstEtag);
			assert.equal(afterEtag, computeBooksEtag(afterBody));
			const afterJson = JSON.parse(afterBody);
			assert.equal(afterJson.volumes[0].chapters[0].likesCount, 1);
			assert.deepEqual(afterJson.chapterVersionLikes, [
				{ chapterId, versionId: 'default', count: 1 }
			]);

			// The same fresh ETag now round-trips to 304 again.
			assert.equal((await callGet(afterEtag)).status, 304);
		} finally {
			await db.delete(books).where(eq(books.id, bookId));
			await db.delete(user).where(eq(user.id, userId));
		}
	});

	dbIt('returns 404 for a missing book', async () => {
		const { GET } = await import('./[bookId]/+server');
		const missingId = 'missing-book-' + randomUUID().slice(0, 8);
		const response = await GET({
			params: { bookId: missingId },
			request: new Request('https://example.test/api/books/' + missingId)
		} as Parameters<typeof GET>[0]);
		assert.equal(response.status, 404);
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
