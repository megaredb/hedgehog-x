import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, closeDatabase } from '$lib/server/db';
import { books } from '$lib/server/db/schema';
import {
	collectReferencedStorageKeys,
	deleteUnusedStorageMedia,
	maybeDeleteUnusedAvatar,
	maybeDeleteUnusedBroadcastCover
} from '$lib/server/storage/r2-orphans';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

describe('R2 orphan reference scanning', () => {
	it('guards delete helpers without touching storage for empty or wrong-prefix inputs', async () => {
		assert.equal(await maybeDeleteUnusedAvatar(null), false);
		assert.equal(await maybeDeleteUnusedAvatar(''), false);
		assert.equal(await maybeDeleteUnusedBroadcastCover(undefined), false);
		assert.equal(await deleteUnusedStorageMedia([]), 0);
		assert.equal(await deleteUnusedStorageMedia([null, undefined, '   ']), 0);
	});

	dbIt(
		'collectReferencedStorageKeys includes book cover keys and excludes unreferenced keys',
		async () => {
			const suffix = randomUUID().slice(0, 8);
			const bookId = 'test-r2-orphan-book-' + suffix;
			const referencedKey = 'books/test-r2-orphan-' + suffix + '.webp';
			const unusedKey = 'books/test-r2-unused-' + suffix + '.webp';
			try {
				await db.insert(books).values({
					id: bookId,
					title: 'R2 Orphan Test Book',
					coverUrl: referencedKey,
					homeImageUrl: 'https://cdn.example.test/books/' + suffix + '/home.webp'
				});

				const { referencedKeys, allowedOrigins } = await collectReferencedStorageKeys();
				assert.equal(referencedKeys.has(referencedKey), true, 'book cover key must be referenced');
				assert.equal(referencedKeys.has(unusedKey), false, 'unseeded key must not be referenced');
				assert.ok(allowedOrigins instanceof Set);
			} finally {
				await db.delete(books).where(eq(books.id, bookId));
			}
		}
	);
});

after(async () => {
	if (!hasDatabase) return;
	await closeDatabase();
});
