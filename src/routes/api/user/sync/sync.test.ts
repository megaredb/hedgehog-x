import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

function userLocals(id: string | null) {
	return {
		user: id
			? { id, name: 'Sync Contract Test', createdAt: new Date('2025-01-01T00:00:00Z') }
			: null
	};
}

function syncRequest(body: string | Record<string, unknown>, headers: Record<string, string> = {}) {
	return new Request('https://example.test/api/user/sync', {
		method: 'POST',
		headers: { 'content-type': 'application/json', ...headers },
		body: typeof body === 'string' ? body : JSON.stringify(body)
	});
}

describe('GET/POST /api/user/sync request contract (real route handler)', () => {
	it('GET without a session returns 401 Unauthorized', async () => {
		const { GET } = await import('./+server');
		const response = await GET({
			locals: userLocals(null),
			request: new Request('https://example.test/api/user/sync')
		} as never);
		assert.equal(response.status, 401);
		assert.deepEqual(await response.json(), { error: 'Unauthorized' });
	});

	it('POST without a session returns 401 even with an invalid body', async () => {
		const { POST } = await import('./+server');
		const response = await POST({
			locals: userLocals(null),
			request: syncRequest('not-json')
		} as never);
		assert.equal(response.status, 401);
		assert.deepEqual(await response.json(), { error: 'Unauthorized' });
	});

	it('POST with invalid JSON returns 400', async () => {
		const { POST } = await import('./+server');
		const response = await POST({
			locals: userLocals('contract-' + randomUUID()),
			request: syncRequest('not-json')
		} as never);
		assert.equal(response.status, 400);
		assert.deepEqual(await response.json(), { error: 'Invalid JSON request body' });
	});

	it('POST with a non-object JSON body returns 400', async () => {
		const { POST } = await import('./+server');
		for (const body of ['[]', 'null', '"text"', '42']) {
			const response = await POST({
				locals: userLocals('contract-' + randomUUID()),
				request: syncRequest(body)
			} as never);
			assert.equal(response.status, 400, body);
			assert.deepEqual(await response.json(), { error: 'Body must be a JSON object' });
		}
	});

	it('POST rejects non-array update fields and array preferencesUpdate with 400', async () => {
		const { POST } = await import('./+server');
		const fieldCases = [
			{ progressUpdates: 'oops' },
			{ bookmarkUpdates: { id: 'x' } },
			{ volumeLikeUpdates: 1 },
			{ chapterLikeUpdates: true },
			{ historyUpdates: 'x' }
		];
		for (const body of fieldCases) {
			const response = await POST({
				locals: userLocals('contract-' + randomUUID()),
				request: syncRequest(body)
			} as never);
			assert.equal(response.status, 400, JSON.stringify(body));
			assert.deepEqual(await response.json(), { error: 'Each update field must be an array' });
		}

		const prefsResponse = await POST({
			locals: userLocals('contract-' + randomUUID()),
			request: syncRequest({ preferencesUpdate: [] })
		} as never);
		assert.equal(prefsResponse.status, 400);
		assert.deepEqual(await prefsResponse.json(), {
			error: 'preferencesUpdate must be a JSON object'
		});
	});

	it('POST rejects batches above 100 items with 413', async () => {
		const { POST } = await import('./+server');
		const items = Array.from({ length: 101 }, (_, index) => ({
			chapterId: 'chapter-' + index,
			progressSeconds: 1
		}));
		const response = await POST({
			locals: userLocals('contract-' + randomUUID()),
			request: syncRequest({ progressUpdates: items })
		} as never);
		assert.equal(response.status, 413);
		assert.deepEqual(await response.json(), {
			error: 'Too many items in one batch',
			max: 100
		});
	});

	it('POST rejects bodies over 1 MiB by declared length or actual bytes with 413', async () => {
		const { POST } = await import('./+server');
		const declared = await POST({
			locals: userLocals('contract-' + randomUUID()),
			request: syncRequest({}, { 'content-length': String(1024 * 1024 + 1) })
		} as never);
		assert.equal(declared.status, 413);
		assert.deepEqual(await declared.json(), {
			error: 'Sync body is too large',
			maxBytes: 1024 * 1024
		});

		const oversized = JSON.stringify({ note: 'x'.repeat(1024 * 1024 + 1) });
		const actual = await POST({
			locals: userLocals('contract-' + randomUUID()),
			request: syncRequest(oversized)
		} as never);
		assert.equal(actual.status, 413);
		assert.deepEqual(await actual.json(), {
			error: 'Sync body is too large',
			maxBytes: 1024 * 1024
		});
	});
});

describe('POST /api/user/sync ownership (real route handler + PostgreSQL)', () => {
	dbIt("ignores body userId and never updates another user's bookmarks or progress", async () => {
		const { db } = await import('$lib/server/db');
		const { books, volumes, chapters, bookmarks, chapterLikes, listeningProgress } =
			await import('$lib/server/db/schema');
		const { user } = await import('$lib/server/db/auth.schema');
		const { and, eq } = await import('drizzle-orm');
		const { GET, POST } = await import('./+server');

		const suffix = randomUUID().slice(0, 8);
		const victimId = 'test-sync-victim-' + suffix;
		const attackerId = 'test-sync-attacker-' + suffix;
		const bookId = 'test-sync-book-' + suffix;
		const volumeId = 'test-sync-volume-' + suffix;
		const chapterId = 'test-sync-chapter-' + suffix;
		const victimBookmarkId = randomUUID();
		const attackerBookmarkId = randomUUID();

		try {
			await db.insert(user).values([
				{ id: victimId, name: 'Victim', email: victimId + '@example.test', emailVerified: true },
				{
					id: attackerId,
					name: 'Attacker',
					email: attackerId + '@example.test',
					emailVerified: true
				}
			]);
			await db.insert(books).values({ id: bookId, title: 'Sync Ownership Book' });
			await db.insert(volumes).values({
				id: volumeId,
				bookId,
				volumeNumber: 1,
				title: 'Sync Ownership Volume'
			});
			await db.insert(chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'Sync Ownership Chapter',
				audioUrl: 'https://example.test/audio/sync.mp3',
				durationSeconds: 100,
				published: true
			});
			await db.insert(bookmarks).values({
				id: victimBookmarkId,
				userId: victimId,
				chapterId,
				versionId: 'default',
				timestampSeconds: 10,
				note: 'victim note'
			});

			const postResponse = await POST({
				locals: userLocals(attackerId),
				request: syncRequest({
					userId: victimId,
					ownerUserId: victimId,
					progressUpdates: [
						{ chapterId, progressSeconds: 42, updatedAt: Date.now(), versionId: 'default' }
					],
					chapterLikeUpdates: [{ chapterId, action: 'like', versionId: 'default' }],
					bookmarkUpdates: [
						{
							id: victimBookmarkId,
							chapterId,
							timestampSeconds: 99,
							note: 'hijacked',
							action: 'upsert'
						},
						{
							id: attackerBookmarkId,
							chapterId,
							timestampSeconds: 20,
							note: 'attacker note',
							action: 'upsert'
						}
					]
				})
			} as never);
			assert.equal(postResponse.status, 200);
			const postBody = await postResponse.json();
			assert.equal(postBody.success, true);
			assert.equal(postBody.skipped, 0);
			assert.equal(postBody.progressCount, 1);
			assert.equal(postBody.chapterLikesCount, 1);
			assert.equal(postBody.bookmarksCount, 2);
			assert.notEqual(
				postBody.bookmarkIdMap[victimBookmarkId],
				undefined,
				'foreign bookmark id should be reassigned to a fresh id for the attacker'
			);
			assert.notEqual(postBody.bookmarkIdMap[victimBookmarkId], victimBookmarkId);

			// Victim's bookmark is untouched.
			const victimBookmark = await db.query.bookmarks.findFirst({
				where: (table, { eq: equals }) => equals(table.id, victimBookmarkId)
			});
			assert.equal(victimBookmark?.userId, victimId);
			assert.equal(victimBookmark?.note, 'victim note');
			assert.equal(victimBookmark?.timestampSeconds, 10);

			// The reassigned id and attacker's own id belong to the attacker.
			const attackerBookmark = await db.query.bookmarks.findFirst({
				where: (table, { eq: equals }) => equals(table.id, attackerBookmarkId)
			});
			assert.equal(attackerBookmark?.userId, attackerId);
			const reassignedBookmark = await db.query.bookmarks.findFirst({
				where: (table, { eq: equals }) => equals(table.id, postBody.bookmarkIdMap[victimBookmarkId])
			});
			assert.equal(reassignedBookmark?.userId, attackerId);
			assert.equal(reassignedBookmark?.note, 'hijacked');

			// Progress and like are stored for the session user, never the body userId.
			const attackerProgress = await db
				.select()
				.from(listeningProgress)
				.where(
					and(eq(listeningProgress.userId, attackerId), eq(listeningProgress.chapterId, chapterId))
				);
			assert.equal(attackerProgress.length, 1);
			assert.equal(attackerProgress[0].progressSeconds, 42);
			const victimProgress = await db
				.select()
				.from(listeningProgress)
				.where(
					and(eq(listeningProgress.userId, victimId), eq(listeningProgress.chapterId, chapterId))
				);
			assert.equal(victimProgress.length, 0);
			const attackerLikes = await db
				.select()
				.from(chapterLikes)
				.where(and(eq(chapterLikes.userId, attackerId), eq(chapterLikes.chapterId, chapterId)));
			assert.equal(attackerLikes.length, 1);
			const victimLikes = await db
				.select()
				.from(chapterLikes)
				.where(and(eq(chapterLikes.userId, victimId), eq(chapterLikes.chapterId, chapterId)));
			assert.equal(victimLikes.length, 0);

			// A delete using the victim's bookmark id must not remove the victim's row.
			const deleteResponse = await POST({
				locals: userLocals(attackerId),
				request: syncRequest({
					bookmarkUpdates: [{ id: victimBookmarkId, action: 'delete' }]
				})
			} as never);
			assert.equal(deleteResponse.status, 200);
			const stillThere = await db.query.bookmarks.findFirst({
				where: (table, { eq: equals }) => equals(table.id, victimBookmarkId)
			});
			assert.equal(stillThere?.userId, victimId);

			// GET hydrates only the session owner's rows.
			const getResponse = await GET({
				locals: userLocals(attackerId),
				request: new Request('https://example.test/api/user/sync')
			} as never);
			assert.equal(getResponse.status, 200);
			const payload = await getResponse.json();
			assert.equal(payload.authenticated, true);
			assert.equal(payload.userId, attackerId);
			assert.deepEqual(
				payload.listeningProgress.map((item: { chapterId: string; progressSeconds: number }) => [
					item.chapterId,
					item.progressSeconds
				]),
				[[chapterId, 42]]
			);
			assert.equal(
				payload.chapterLikes.some((item: { chapterId: string }) => item.chapterId === chapterId),
				true
			);
			assert.equal(
				payload.bookmarks.some((item: { id: string }) => item.id === victimBookmarkId),
				false
			);

			const victimGet = await GET({
				locals: userLocals(victimId),
				request: new Request('https://example.test/api/user/sync')
			} as never);
			const victimPayload = await victimGet.json();
			assert.equal(victimPayload.userId, victimId);
			assert.equal(
				victimPayload.bookmarks.some((item: { id: string }) => item.id === victimBookmarkId),
				true
			);
			assert.equal(
				victimPayload.listeningProgress.some(
					(item: { chapterId: string }) => item.chapterId === chapterId
				),
				false
			);
		} finally {
			await db.delete(books).where(eq(books.id, bookId));
			await db.delete(user).where(eq(user.id, victimId));
			await db.delete(user).where(eq(user.id, attackerId));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
