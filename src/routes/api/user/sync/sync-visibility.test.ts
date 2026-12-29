import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

function localsFor(user: { id: string; name: string; role?: string | null }) {
	return {
		user: { ...user, createdAt: new Date('2025-01-01T00:00:00Z') },
		session: null
	};
}

function postSync(user: { id: string; name: string; role?: string | null }, body: unknown) {
	return new Request('https://example.test/api/user/sync', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
}

describe('POST /api/user/sync publication visibility (real route handler + PostgreSQL)', () => {
	dbIt(
		'rejects likes/progress/history/bookmarks for unpublished chapters and volumes',
		async () => {
			const { db } = await import('$lib/server/db');
			const {
				books,
				volumes,
				chapters,
				bookmarks,
				chapterLikes,
				listeningProgress,
				listeningHistory,
				volumeLikes
			} = await import('$lib/server/db/schema');
			const { user } = await import('$lib/server/db/auth.schema');
			const { and, eq, inArray } = await import('drizzle-orm');
			const { POST } = await import('./+server');

			const suffix = randomUUID().slice(0, 8);
			const userId = 'test-sync-vis-user-' + suffix;
			const bookId = 'test-sync-vis-book-' + suffix;
			const publishedVolumeId = 'test-sync-vis-pub-vol-' + suffix;
			const hiddenVolumeId = 'test-sync-vis-hidden-vol-' + suffix;
			const publishedChapterId = 'test-sync-vis-pub-ch-' + suffix;
			const hiddenVolumeChapterId = 'test-sync-vis-hidden-ch-' + suffix;
			const draftChapterId = 'test-sync-vis-draft-ch-' + suffix;
			const publishedBookmarkId = randomUUID();

			try {
				await db.insert(user).values({
					id: userId,
					name: 'Sync Visibility User',
					email: userId + '@example.test',
					emailVerified: true
				});
				await db.insert(books).values({ id: bookId, title: 'Sync Visibility Book' });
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
				await db.insert(chapters).values([
					{
						id: publishedChapterId,
						volumeId: publishedVolumeId,
						chapterNumber: 1,
						title: 'Published chapter',
						audioUrl: 'https://example.test/audio/published.mp3',
						durationSeconds: 100,
						published: true
					},
					{
						id: hiddenVolumeChapterId,
						volumeId: hiddenVolumeId,
						chapterNumber: 1,
						title: 'Chapter in hidden volume',
						audioUrl: 'https://example.test/audio/hidden-volume.mp3',
						durationSeconds: 100,
						published: true
					},
					{
						id: draftChapterId,
						volumeId: publishedVolumeId,
						chapterNumber: 2,
						title: 'Draft chapter',
						audioUrl: 'https://example.test/audio/draft.mp3',
						durationSeconds: 100,
						published: false
					}
				]);

				const now = Date.now();
				const chapterIds = [publishedChapterId, hiddenVolumeChapterId, draftChapterId];
				const response = await POST({
					locals: localsFor({ id: userId, name: 'Sync Visibility User' }),
					request: postSync(
						{ id: userId, name: 'Sync Visibility User' },
						{
							progressUpdates: chapterIds.map((chapterId) => ({
								chapterId,
								progressSeconds: 42,
								updatedAt: now,
								versionId: 'default'
							})),
							chapterLikeUpdates: chapterIds.map((chapterId) => ({
								chapterId,
								versionId: 'default',
								action: 'like'
							})),
							historyUpdates: chapterIds.map((chapterId) => ({
								id: randomUUID(),
								chapterId,
								versionId: 'default',
								startedAt: now - 10_000,
								endedAt: now,
								startPositionSeconds: 0,
								endPositionSeconds: 42,
								listenedSeconds: 42,
								isCompleted: false
							})),
							bookmarkUpdates: [
								{
									id: publishedBookmarkId,
									chapterId: publishedChapterId,
									timestampSeconds: 5,
									action: 'upsert'
								},
								...chapterIds.slice(1).map((chapterId) => ({
									id: randomUUID(),
									chapterId,
									timestampSeconds: 5,
									action: 'upsert'
								}))
							],
							volumeLikeUpdates: [
								{ volumeId: publishedVolumeId, action: 'like' },
								{ volumeId: hiddenVolumeId, action: 'like' }
							]
						}
					)
				} as never);

				assert.equal(response.status, 200);
				const body = await response.json();
				assert.equal(body.success, true);
				assert.equal(body.progressCount, 1);
				assert.equal(body.chapterLikesCount, 1);
				assert.equal(body.historyCount, 1);
				assert.equal(body.bookmarksCount, 1);
				assert.equal(body.volumeLikesCount, 1);
				// 2 hidden/draft progress + 2 likes + 2 history + 2 bookmarks + 1 hidden volume
				assert.equal(body.skipped, 9);
				assert.equal(body.rejected, 9);

				const hiddenProgress = await db
					.select()
					.from(listeningProgress)
					.where(
						and(
							eq(listeningProgress.userId, userId),
							inArray(listeningProgress.chapterId, [hiddenVolumeChapterId, draftChapterId])
						)
					);
				assert.equal(hiddenProgress.length, 0);
				const hiddenLikes = await db
					.select()
					.from(chapterLikes)
					.where(
						and(
							eq(chapterLikes.userId, userId),
							inArray(chapterLikes.chapterId, [hiddenVolumeChapterId, draftChapterId])
						)
					);
				assert.equal(hiddenLikes.length, 0);
				const hiddenHistory = await db
					.select()
					.from(listeningHistory)
					.where(
						and(
							eq(listeningHistory.userId, userId),
							inArray(listeningHistory.chapterId, [hiddenVolumeChapterId, draftChapterId])
						)
					);
				assert.equal(hiddenHistory.length, 0);
				const hiddenBookmarks = await db
					.select()
					.from(bookmarks)
					.where(
						and(
							eq(bookmarks.userId, userId),
							inArray(bookmarks.chapterId, [hiddenVolumeChapterId, draftChapterId])
						)
					);
				assert.equal(hiddenBookmarks.length, 0);
				const hiddenVolumeLike = await db
					.select()
					.from(volumeLikes)
					.where(and(eq(volumeLikes.userId, userId), eq(volumeLikes.volumeId, hiddenVolumeId)));
				assert.equal(hiddenVolumeLike.length, 0);
				const visibleBookmark = await db.query.bookmarks.findFirst({
					where: (table, { eq: equals }) => equals(table.id, publishedBookmarkId)
				});
				assert.equal(visibleBookmark?.userId, userId);
			} finally {
				await db.delete(books).where(eq(books.id, bookId));
				await db.delete(user).where(eq(user.id, userId));
			}
		}
	);

	dbIt('keeps draft preview writes for admins and returns 400 for bookmark id > 36', async () => {
		const { db } = await import('$lib/server/db');
		const { books, volumes, chapters, listeningProgress } = await import('$lib/server/db/schema');
		const { user } = await import('$lib/server/db/auth.schema');
		const { and, eq } = await import('drizzle-orm');
		const { POST } = await import('./+server');

		const suffix = randomUUID().slice(0, 8);
		const adminId = 'test-sync-vis-admin-' + suffix;
		const bookId = 'test-sync-vis-admin-book-' + suffix;
		const volumeId = 'test-sync-vis-admin-vol-' + suffix;
		const draftChapterId = 'test-sync-vis-admin-ch-' + suffix;

		try {
			await db.insert(user).values({
				id: adminId,
				name: 'Sync Visibility Admin',
				email: adminId + '@example.test',
				emailVerified: true
			});
			await db.insert(books).values({ id: bookId, title: 'Sync Visibility Admin Book' });
			await db.insert(volumes).values({
				id: volumeId,
				bookId,
				volumeNumber: 1,
				title: 'Draft volume',
				published: false
			});
			await db.insert(chapters).values({
				id: draftChapterId,
				volumeId,
				chapterNumber: 1,
				title: 'Draft chapter',
				audioUrl: 'https://example.test/audio/draft-admin.mp3',
				durationSeconds: 100,
				published: false
			});

			const admin = { id: adminId, name: 'Sync Visibility Admin', role: 'admin' };
			const previewResponse = await POST({
				locals: localsFor(admin),
				request: postSync(admin, {
					progressUpdates: [
						{ chapterId: draftChapterId, progressSeconds: 12, versionId: 'default' }
					]
				})
			} as never);
			assert.equal(previewResponse.status, 200);
			const previewBody = await previewResponse.json();
			assert.equal(previewBody.progressCount, 1);
			assert.equal(previewBody.skipped, 0);
			const previewProgress = await db
				.select()
				.from(listeningProgress)
				.where(
					and(
						eq(listeningProgress.userId, adminId),
						eq(listeningProgress.chapterId, draftChapterId)
					)
				);
			assert.equal(previewProgress.length, 1);

			const longId = 'x'.repeat(37);
			const longIdResponse = await POST({
				locals: localsFor(admin),
				request: postSync(admin, {
					bookmarkUpdates: [
						{ id: longId, chapterId: draftChapterId, timestampSeconds: 5, action: 'upsert' }
					]
				})
			} as never);
			assert.equal(longIdResponse.status, 400);
			assert.deepEqual(await longIdResponse.json(), {
				error: 'Bookmark id is too long',
				maxLength: 36
			});
			const found = await db.query.bookmarks.findFirst({
				where: (table, { eq: equals }) => equals(table.id, longId)
			});
			assert.equal(found, undefined);
		} finally {
			await db.delete(books).where(eq(books.id, bookId));
			await db.delete(user).where(eq(user.id, adminId));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
