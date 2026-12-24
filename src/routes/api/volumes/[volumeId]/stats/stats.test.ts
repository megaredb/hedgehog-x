import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../../../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

describe('GET /api/volumes/[volumeId]/stats cache and publication filters (real route handler + PostgreSQL)', () => {
	dbIt(
		'caches published aggregates publicly and never shares unpublished volume data',
		async () => {
			const { db } = await import('$lib/server/db');
			const { books, volumes, chapters, chapterLikes, listeningSessions } =
				await import('$lib/server/db/schema');
			const { user } = await import('$lib/server/db/auth.schema');
			const { eq } = await import('drizzle-orm');
			const { GET } = await import('./+server');

			const suffix = randomUUID().slice(0, 8);
			const userId = 'test-stats-user-' + suffix;
			const bookId = 'test-stats-book-' + suffix;
			const publishedVolumeId = 'test-stats-pub-vol-' + suffix;
			const hiddenVolumeId = 'test-stats-hidden-vol-' + suffix;
			const publishedChapterId = 'test-stats-pub-ch-' + suffix;
			const draftChapterId = 'test-stats-draft-ch-' + suffix;
			const hiddenVolumeChapterId = 'test-stats-hidden-ch-' + suffix;

			try {
				await db.insert(user).values({
					id: userId,
					name: 'Stats User',
					email: userId + '@example.test',
					emailVerified: true
				});
				await db.insert(books).values({ id: bookId, title: 'Stats Test Book' });
				await db.insert(volumes).values([
					{
						id: publishedVolumeId,
						bookId,
						volumeNumber: 1,
						title: 'Published stats volume',
						published: true
					},
					{
						id: hiddenVolumeId,
						bookId,
						volumeNumber: 2,
						title: 'Hidden stats volume',
						published: false
					}
				]);
				await db.insert(chapters).values([
					{
						id: publishedChapterId,
						volumeId: publishedVolumeId,
						chapterNumber: 1,
						title: 'Published stats chapter',
						audioUrl: 'https://example.test/audio/stats-pub.mp3',
						durationSeconds: 100,
						published: true
					},
					{
						id: draftChapterId,
						volumeId: publishedVolumeId,
						chapterNumber: 2,
						title: 'Draft stats chapter',
						audioUrl: 'https://example.test/audio/stats-draft.mp3',
						durationSeconds: 100,
						published: false
					},
					{
						id: hiddenVolumeChapterId,
						volumeId: hiddenVolumeId,
						chapterNumber: 1,
						title: 'Hidden volume stats chapter',
						audioUrl: 'https://example.test/audio/stats-hidden.mp3',
						durationSeconds: 100,
						published: true
					}
				]);
				await db.insert(chapterLikes).values([
					{ userId, chapterId: publishedChapterId, versionId: 'default' },
					{ userId, chapterId: draftChapterId, versionId: 'default' },
					{ userId, chapterId: hiddenVolumeChapterId, versionId: 'default' }
				]);
				await db.insert(listeningSessions).values([
					{
						userId,
						chapterId: publishedChapterId,
						volumeId: publishedVolumeId,
						bookId,
						versionId: 'default',
						listenedSeconds: 30
					},
					{
						userId,
						chapterId: draftChapterId,
						volumeId: publishedVolumeId,
						bookId,
						versionId: 'default',
						listenedSeconds: 20
					},
					{
						userId,
						chapterId: hiddenVolumeChapterId,
						volumeId: hiddenVolumeId,
						bookId,
						versionId: 'default',
						listenedSeconds: 50
					}
				]);

				const publicResponse = await GET({
					locals: { user: null },
					params: { volumeId: publishedVolumeId }
				} as never);
				assert.equal(publicResponse.status, 200);
				assert.equal(
					publicResponse.headers.get('cache-control'),
					'public, max-age=5, stale-while-revalidate=30'
				);
				const publicBody = await publicResponse.json();
				assert.equal(publicBody.likes, 1);
				assert.equal(publicBody.listenedSeconds, 30);
				assert.deepEqual(Object.keys(publicBody.chapterLikes), [publishedChapterId]);

				const anonymousHidden = await GET({
					locals: { user: null },
					params: { volumeId: hiddenVolumeId }
				} as never);
				assert.equal(anonymousHidden.status, 404);

				const adminResponse = await GET({
					locals: { user: { id: userId, role: 'admin' } },
					params: { volumeId: hiddenVolumeId }
				} as never);
				assert.equal(adminResponse.status, 200);
				assert.equal(adminResponse.headers.get('cache-control'), 'private, no-store');
				const adminBody = await adminResponse.json();
				assert.equal(adminBody.likes, 1);
				assert.equal(adminBody.listenedSeconds, 50);
			} finally {
				await db.delete(books).where(eq(books.id, bookId));
				await db.delete(user).where(eq(user.id, userId));
			}
		}
	);
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
