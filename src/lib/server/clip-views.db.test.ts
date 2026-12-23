import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbTest = (name: string, fn: () => Promise<void>) =>
	test(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

dbTest(
	'recordClipView is idempotent per viewer per day and bumps viewsCount only once',
	async () => {
		const { db } = await import('$lib/server/db');
		const schema = await import('$lib/server/db/schema');
		const { and, eq } = await import('drizzle-orm');
		const { recordClipView } = await import('$lib/server/clip-views');
		const suffix = randomUUID().slice(0, 8);
		const bookId = 'cv-book-' + suffix;
		const volumeId = 'cv-vol-' + suffix;
		const chapterId = 'cv-ch-' + suffix;
		const clipId = 'cvclip-' + suffix;
		const now = new Date('2026-12-23T12:00:00.000Z');
		try {
			await db.insert(schema.books).values({ id: bookId, title: 'Clip views test book' });
			await db.insert(schema.volumes).values({
				id: volumeId,
				bookId,
				title: 'Clip views test volume',
				published: true
			});
			await db.insert(schema.chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'Clip views test chapter',
				audioUrl: '/clip-views-test.mp3',
				durationSeconds: 600,
				published: true
			});
			await db.insert(schema.sharedClips).values({
				id: clipId,
				chapterId,
				startSeconds: 10,
				endSeconds: 30,
				isPublic: true
			});

			const first = await recordClipView({ clipId, viewerKey: 'u:viewer-1', now });
			assert.deepEqual(first, { counted: true, viewsCount: 1 });
			const duplicate = await recordClipView({ clipId, viewerKey: 'u:viewer-1', now });
			assert.deepEqual(duplicate, { counted: false, viewsCount: 1 });
			const secondViewer = await recordClipView({ clipId, viewerKey: 'u:viewer-2', now });
			assert.deepEqual(secondViewer, { counted: true, viewsCount: 2 });
			const nextDay = await recordClipView({
				clipId,
				viewerKey: 'u:viewer-1',
				now: new Date('2026-12-24T00:00:01.000Z')
			});
			assert.deepEqual(nextDay, { counted: true, viewsCount: 3 });

			const [stored] = await db
				.select({ viewsCount: schema.sharedClips.viewsCount })
				.from(schema.sharedClips)
				.where(eq(schema.sharedClips.id, clipId));
			assert.equal(stored?.viewsCount, 3);
			const rows = await db
				.select()
				.from(schema.sharedClipViews)
				.where(and(eq(schema.sharedClipViews.clipId, clipId)));
			assert.equal(rows.length, 3);
		} finally {
			await db.delete(schema.sharedClips).where(eq(schema.sharedClips.id, clipId));
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
