import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../../../../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

function completeRequest(body: Record<string, unknown>) {
	return {
		locals: { user: { id: 'multipart-admin-test', role: 'admin' } },
		request: new Request('https://example.test/api/admin/r2/files/multipart', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				action: 'complete',
				type: 'audio',
				uploadId: 'upload-test-id',
				key: 'audio/' + randomUUID() + '.mp3',
				originalName: 'test.mp3',
				totalSize: 1024,
				parts: [{ partNumber: 1, etag: '"etag-1"' }],
				...body
			})
		})
	};
}

describe('POST /api/admin/r2/files/multipart parent validation (real route handler + PostgreSQL)', () => {
	dbIt('rejects unknown book and volume parents before completing the upload', async () => {
		const { db } = await import('$lib/server/db');
		const { books, volumes } = await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');
		const { POST } = (await import('./+server')) as unknown as {
			POST: (event: unknown) => Promise<Response>;
		};

		const suffix = randomUUID().slice(0, 8);
		const bookId = 'test-multipart-book-' + suffix;
		const otherBookId = 'test-multipart-other-book-' + suffix;
		const volumeId = 'test-multipart-volume-' + suffix;

		try {
			await db.insert(books).values([
				{ id: bookId, title: 'Multipart Book' },
				{ id: otherBookId, title: 'Other Multipart Book' }
			]);
			await db.insert(volumes).values({
				id: volumeId,
				bookId: otherBookId,
				volumeNumber: 1,
				title: 'Multipart Volume'
			});

			const missingBook = await POST(completeRequest({ bookId: 'missing-book-' + suffix })).catch(
				(e: { status?: number }) => e
			);
			assert.equal((missingBook as { status?: number }).status, 400);

			const missingVolume = await POST(
				completeRequest({ volumeId: 'missing-volume-' + suffix })
			).catch((e: { status?: number }) => e);
			assert.equal((missingVolume as { status?: number }).status, 400);

			const mismatched = await POST(completeRequest({ bookId, volumeId })).catch(
				(e: { status?: number }) => e
			);
			assert.equal((mismatched as { status?: number }).status, 400);
		} finally {
			await db.delete(books).where(eq(books.id, bookId));
			await db.delete(books).where(eq(books.id, otherBookId));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
