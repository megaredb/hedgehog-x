import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

function unique(prefix: string): string {
	return prefix + '-' + randomUUID().slice(0, 8);
}

describe('broadcast timeline close-open-segment', () => {
	dbIt('markBroadcastEnded closes the open official segment at the playlist position', async () => {
		const { db } = await import('$lib/server/db');
		const { and, eq, isNull } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { markBroadcastEnded } = await import('$lib/server/broadcast-state');
		const bookId = unique('w8-book');
		const volumeId = unique('w8-volume');
		const chapterId = unique('w8-chapter');
		const broadcastId = unique('w8-broadcast');
		const itemId = randomUUID();
		const now = new Date('2026-05-01T12:00:00.000Z');
		const startedAt = new Date(now.getTime() - 20_000);
		try {
			await db.insert(schema.books).values({ id: bookId, title: 'W8 test book' });
			await db.insert(schema.volumes).values({
				id: volumeId,
				bookId,
				title: 'W8 test volume',
				published: true
			});
			await db.insert(schema.chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'W8 test chapter',
				audioUrl: '/w8-test.mp3',
				durationSeconds: 600,
				published: false
			});
			await db.insert(schema.broadcasts).values({
				id: broadcastId,
				chapterId,
				title: 'W8 official timeline',
				scheduledStartAt: new Date(now.getTime() - 60_000),
				startedAt,
				saveRecording: false,
				autoStart: false
			});
			await db.insert(schema.broadcastItems).values({
				id: itemId,
				broadcastId,
				position: 0,
				chapterId,
				versionId: 'default',
				title: 'W8 test chapter',
				chapterNumber: 1,
				volumeId,
				volumeTitle: 'W8 test volume',
				bookId,
				bookTitle: 'W8 test book',
				audioUrl: '/w8-test.mp3',
				durationSeconds: 600
			});

			const endedAt = new Date(startedAt.getTime() + 42_900);
			const ended = await markBroadcastEnded(broadcastId, endedAt);
			assert.equal(ended?.endedAt?.getTime(), endedAt.getTime());
			const segments = await db
				.select()
				.from(schema.broadcastTimelineSegments)
				.where(eq(schema.broadcastTimelineSegments.broadcastId, broadcastId));
			assert.equal(segments.length, 1);
			assert.equal(segments[0].programEndSeconds, 42);
			assert.equal(segments[0].audioEndSeconds, 42);
			const open = await db
				.select()
				.from(schema.broadcastTimelineSegments)
				.where(
					and(
						eq(schema.broadcastTimelineSegments.broadcastId, broadcastId),
						isNull(schema.broadcastTimelineSegments.programEndSeconds)
					)
				);
			assert.equal(open.length, 0);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(schema.broadcasts).where(eq(schema.broadcasts.id, broadcastId));
		}
	});

	dbIt('host pause, resume and rate change share one close/open-segment contract', async () => {
		const { db } = await import('$lib/server/db');
		const { eq } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { setBroadcastPlayback, setBroadcastPlaybackRate } =
			await import('$lib/server/broadcast-host');
		const hostUserId = unique('w8-host');
		const bookId = unique('w8-book');
		const volumeId = unique('w8-volume');
		const chapterId = unique('w8-chapter');
		const broadcastId = unique('w8-broadcast');
		const itemId = randomUUID();
		const now = new Date('2026-05-01T12:00:00.000Z');
		const startedAt = new Date(now.getTime() - 20_000);
		try {
			await db.insert(schema.user).values({
				id: hostUserId,
				name: 'W8 Host',
				email: hostUserId + '@example.test',
				emailVerified: true
			});
			await db.insert(schema.books).values({ id: bookId, title: 'W8 host test book' });
			await db.insert(schema.volumes).values({
				id: volumeId,
				bookId,
				title: 'W8 host test volume',
				published: true
			});
			await db.insert(schema.chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'W8 host test chapter',
				audioUrl: '/w8-host.mp3',
				durationSeconds: 600,
				published: true
			});
			await db.insert(schema.broadcasts).values({
				id: broadcastId,
				chapterId,
				title: 'W8 host timeline',
				scheduledStartAt: new Date(now.getTime() - 60_000),
				startedAt,
				hostUserId,
				playbackPositionSeconds: 10,
				playbackUpdatedAt: new Date(now.getTime() - 10_000),
				playbackPlaying: true,
				playbackRate: 2,
				saveRecording: false,
				autoStart: false
			});
			await db.insert(schema.broadcastItems).values({
				id: itemId,
				broadcastId,
				position: 0,
				chapterId,
				versionId: 'default',
				title: 'W8 host test chapter',
				chapterNumber: 1,
				volumeId,
				volumeTitle: 'W8 host test volume',
				bookId,
				bookTitle: 'W8 host test book',
				audioUrl: '/w8-host.mp3',
				durationSeconds: 600
			});

			const segmentsQuery = () =>
				db
					.select()
					.from(schema.broadcastTimelineSegments)
					.where(eq(schema.broadcastTimelineSegments.broadcastId, broadcastId));

			const paused = await setBroadcastPlayback(broadcastId, 30, false, now);
			assert.equal(paused?.playbackPlaying, false);
			let segments = await segmentsQuery();
			assert.equal(segments.length, 1);
			assert.equal(segments[0].programEndSeconds, 20);
			assert.equal(segments[0].audioEndSeconds, 30);

			const resumed = await setBroadcastPlayback(broadcastId, 30, true, now);
			assert.equal(resumed?.playbackPlaying, true);
			segments = (await segmentsQuery()).sort(
				(a, b) => a.programStartSeconds - b.programStartSeconds
			);
			assert.equal(segments.length, 2);
			assert.equal(segments.filter((segment) => segment.programEndSeconds === null).length, 1);
			assert.equal(segments[1].programStartSeconds, 20);
			assert.equal(segments[1].audioStartSeconds, 30);

			const rateNow = new Date(now.getTime() + 5000);
			const rated = await setBroadcastPlaybackRate(broadcastId, 1.5, rateNow);
			assert.equal(rated?.playbackRate, 1.5);
			segments = (await segmentsQuery()).sort(
				(a, b) => a.programStartSeconds - b.programStartSeconds
			);
			assert.equal(segments.length, 3);
			assert.equal(segments[1].programEndSeconds, 25);
			assert.equal(segments[1].audioEndSeconds, 40);
			assert.equal(segments[2].programStartSeconds, 25);
			assert.equal(segments[2].audioStartSeconds, 40);
			assert.equal(segments[2].playbackRate, 1.5);
			assert.equal(segments[2].programEndSeconds, null);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(schema.user).where(eq(schema.user.id, hostUserId));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
