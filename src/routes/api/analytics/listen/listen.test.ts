import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

const LISTEN_URL = 'https://example.test/api/analytics/listen';

function listenRequest(userId: string | null, ip: string, body: unknown) {
	return {
		request: new Request(LISTEN_URL, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				origin: 'https://example.test'
			},
			body: JSON.stringify(body)
		}),
		locals: userId ? { user: { id: userId } } : { user: null },
		url: new URL(LISTEN_URL),
		getClientAddress: () => ip
	} as never;
}

async function makeFixture(durationSeconds: number) {
	const [{ db }, { eq }, schema] = await Promise.all([
		import('$lib/server/db'),
		import('drizzle-orm'),
		import('$lib/server/db/schema')
	]);
	const suffix = randomUUID().slice(0, 8);
	const bookId = 'w8-book-' + suffix;
	const volumeId = 'w8-vol-' + suffix;
	const chapterId = 'w8-ch-' + suffix;
	await db.insert(schema.books).values({ id: bookId, title: 'W8 analytics book' });
	await db.insert(schema.volumes).values({
		id: volumeId,
		bookId,
		title: 'W8 analytics volume',
		published: true
	});
	await db.insert(schema.chapters).values({
		id: chapterId,
		volumeId,
		chapterNumber: 1,
		title: 'W8 analytics chapter',
		audioUrl: '/w8-analytics-test.mp3',
		durationSeconds,
		published: true
	});
	return { db, eq, schema, suffix, bookId, volumeId, chapterId };
}

async function makeUser(suffix: string) {
	const [{ db }, { user }] = await Promise.all([
		import('$lib/server/db'),
		import('$lib/server/db/auth.schema')
	]);
	const userId = 'w8-user-' + suffix;
	await db.insert(user).values({
		id: userId,
		name: 'W8 analytics user',
		email: userId + '@example.test',
		emailVerified: true
	});
	return { userId, userTable: user };
}

function totalSeconds(rows: Array<{ totalSeconds?: number; listenedSeconds?: number }>): number {
	return rows.reduce((sum, row) => sum + (row.totalSeconds ?? row.listenedSeconds ?? 0), 0);
}

function sumWeights(rows: Array<{ weight: number }>): number {
	return rows.reduce((sum, row) => sum + row.weight, 0);
}

describe('POST /api/analytics/listen trust boundaries (real route handler + PostgreSQL)', () => {
	dbIt('merges duplicate logical sessions and never bumps sessionsCount on repeats', async () => {
		const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(600);
		const { userId, userTable } = await makeUser(suffix);
		const ip = 'w8-ip-' + suffix;
		const { POST } = await import('./+server');
		const { formatDateKey } = await import('$lib/entities/analytics/stats');
		try {
			const startedAt = new Date(Date.now() - 60_000);
			const dateKey = formatDateKey(startedAt);
			const firstAt = startedAt.toISOString();
			const secondAt = new Date(startedAt.getTime() + 30_000).toISOString();
			const first = await POST(
				listenRequest(userId, ip, {
					sessions: [
						{ chapterId, listenedSeconds: 120, startedAt: firstAt, dateKey },
						{ chapterId, listenedSeconds: 80, startedAt: firstAt, dateKey },
						{ chapterId, listenedSeconds: 100, startedAt: secondAt, dateKey }
					]
				})
			);
			assert.equal(first.status, 200);
			const firstBody = await first.json();
			assert.equal(firstBody.accepted, 3);
			assert.equal(firstBody.rejected, 0);
			assert.equal(firstBody.recordedSeconds, 300);

			const sessions = await db
				.select()
				.from(schema.listeningSessions)
				.where(eq(schema.listeningSessions.chapterId, chapterId));
			assert.equal(sessions.length, 2);
			assert.equal(totalSeconds(sessions), 300);
			const stats = await db
				.select()
				.from(schema.dailyListeningStats)
				.where(eq(schema.dailyListeningStats.chapterId, chapterId));
			assert.equal(stats.length, 1);
			assert.equal(stats[0].totalSeconds, 300);
			assert.equal(stats[0].sessionsCount, 2);

			const repeat = await POST(
				listenRequest(userId, ip, {
					sessions: [
						{ chapterId, listenedSeconds: 50, startedAt: firstAt, dateKey },
						{ chapterId, listenedSeconds: 50, startedAt: secondAt, dateKey }
					]
				})
			);
			assert.equal(repeat.status, 200);
			const repeatBody = await repeat.json();
			assert.equal(repeatBody.recordedSeconds, 100);
			const sessionsAfter = await db
				.select()
				.from(schema.listeningSessions)
				.where(eq(schema.listeningSessions.chapterId, chapterId));
			assert.equal(sessionsAfter.length, 2);
			assert.equal(totalSeconds(sessionsAfter), 400);
			const statsAfter = await db
				.select()
				.from(schema.dailyListeningStats)
				.where(eq(schema.dailyListeningStats.chapterId, chapterId));
			assert.equal(statsAfter[0].totalSeconds, 400);
			assert.equal(statsAfter[0].sessionsCount, 2);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(userTable).where(eq(userTable.id, userId));
		}
	});

	dbIt('rejects unknown versionId values and accepts existing chapter versions', async () => {
		const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(600);
		const { userId, userTable } = await makeUser(suffix);
		const ip = 'w8-ip-' + suffix;
		const { POST } = await import('./+server');
		const { formatDateKey } = await import('$lib/entities/analytics/stats');
		const versionId = 'w8alt' + suffix;
		const { audioVersions } = schema;
		try {
			await db.insert(audioVersions).values({ id: versionId, label: 'W8 alternative' });
			await db.insert(schema.chapterAudioVersions).values({
				id: chapterId + ':' + versionId,
				chapterId,
				versionId,
				title: 'W8 alternative',
				audioUrl: '/w8-alt.mp3',
				durationSeconds: 300,
				chapterStart: 0,
				chapterEnd: 1
			});
			const startedAt = new Date(Date.now() - 60_000);
			const dateKey = formatDateKey(startedAt);
			const response = await POST(
				listenRequest(userId, ip, {
					sessions: [
						{ chapterId, versionId: 'default', listenedSeconds: 30, startedAt, dateKey },
						{ chapterId, versionId, listenedSeconds: 40, startedAt, dateKey },
						{
							chapterId,
							versionId: 'missing-' + suffix,
							listenedSeconds: 50,
							startedAt,
							dateKey
						}
					]
				})
			);
			assert.equal(response.status, 200);
			const body = await response.json();
			assert.equal(body.accepted, 2);
			assert.equal(body.rejected, 1);
			assert.equal(body.recordedSeconds, 70);
			assert.ok(
				body.errors.some((message: string) => message.includes('Unknown audio version')),
				JSON.stringify(body.errors)
			);
			const sessions = await db
				.select()
				.from(schema.listeningSessions)
				.where(eq(schema.listeningSessions.chapterId, chapterId));
			assert.deepEqual(sessions.map((row) => row.versionId).sort(), ['default', versionId].sort());
			assert.equal(totalSeconds(sessions), 70);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(audioVersions).where(eq(audioVersions.id, versionId));
			await db.delete(userTable).where(eq(userTable.id, userId));
		}
	});

	dbIt(
		'caps daily credit by chapter duration and scales heatmap weight to credited seconds',
		async () => {
			const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(100);
			const { userId, userTable } = await makeUser(suffix);
			const ip = 'w8-ip-' + suffix;
			const { POST } = await import('./+server');
			const { formatDateKey } = await import('$lib/entities/analytics/stats');
			try {
				const startedAt = new Date(Date.now() - 120_000);
				const dateKey = formatDateKey(startedAt);
				const segments = [{ startSeconds: 0, endSeconds: 100, weight: 1 }];
				const response = await POST(
					listenRequest(userId, ip, {
						sessions: Array.from({ length: 4 }, () => ({
							chapterId,
							listenedSeconds: 100,
							startedAt: startedAt.toISOString(),
							dateKey,
							segments
						}))
					})
				);
				assert.equal(response.status, 200);
				const body = await response.json();
				assert.equal(body.accepted, 4);
				assert.equal(body.recordedSeconds, 200);

				const sessions = await db
					.select()
					.from(schema.listeningSessions)
					.where(eq(schema.listeningSessions.chapterId, chapterId));
				assert.equal(sessions.length, 1);
				assert.equal(sessions[0].listenedSeconds, 200);
				assert.equal(sessions[0].hasHeatmapData, true);
				const stats = await db
					.select()
					.from(schema.dailyListeningStats)
					.where(eq(schema.dailyListeningStats.chapterId, chapterId));
				assert.equal(stats[0].totalSeconds, 200);
				assert.equal(stats[0].sessionsCount, 1);

				const buckets = await db
					.select()
					.from(schema.listeningHeatmapBuckets)
					.where(eq(schema.listeningHeatmapBuckets.chapterId, chapterId));
				assert.equal(buckets.length, 100);
				assert.ok(Math.abs(buckets[0].weight - 2) < 1e-9, String(buckets[0].weight));
				assert.ok(Math.abs(sumWeights(buckets) - 200) < 1e-6);

				const overCap = await POST(
					listenRequest(userId, ip, {
						sessions: [
							{
								chapterId,
								listenedSeconds: 100,
								startedAt: new Date(startedAt.getTime() + 60_000).toISOString(),
								dateKey,
								segments
							}
						]
					})
				);
				assert.equal(overCap.status, 200);
				const overBody = await overCap.json();
				assert.equal(overBody.accepted, 1);
				assert.equal(overBody.recordedSeconds, 0);
				const sessionsAfter = await db
					.select()
					.from(schema.listeningSessions)
					.where(eq(schema.listeningSessions.chapterId, chapterId));
				assert.equal(sessionsAfter.length, 1);
				assert.equal(sessionsAfter[0].listenedSeconds, 200);
				const statsAfter = await db
					.select()
					.from(schema.dailyListeningStats)
					.where(eq(schema.dailyListeningStats.chapterId, chapterId));
				assert.equal(statsAfter[0].totalSeconds, 200);
				const bucketsAfter = await db
					.select()
					.from(schema.listeningHeatmapBuckets)
					.where(eq(schema.listeningHeatmapBuckets.chapterId, chapterId));
				assert.ok(Math.abs(sumWeights(bucketsAfter) - 200) < 1e-6);
			} finally {
				await db.delete(schema.books).where(eq(schema.books.id, bookId));
				await db.delete(userTable).where(eq(userTable.id, userId));
			}
		}
	);

	dbIt(
		'serializes concurrent chunks of one logical session without a unique-violation failure',
		async () => {
			const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(600);
			const { userId, userTable } = await makeUser(suffix);
			const ip = 'w8-ip-' + suffix;
			const { POST } = await import('./+server');
			const { formatDateKey } = await import('$lib/entities/analytics/stats');
			try {
				const startedAt = new Date(Date.now() - 60_000);
				const dateKey = formatDateKey(startedAt);
				const responses = await Promise.all(
					Array.from({ length: 5 }, () =>
						POST(
							listenRequest(userId, ip, {
								chapterId,
								listenedSeconds: 100,
								startedAt: startedAt.toISOString(),
								dateKey
							})
						)
					)
				);
				for (const response of responses) assert.equal(response.status, 200);
				const bodies = await Promise.all(responses.map((response) => response.json()));
				assert.equal(
					bodies.reduce((sum, body) => sum + body.recordedSeconds, 0),
					500
				);
				const sessions = await db
					.select()
					.from(schema.listeningSessions)
					.where(eq(schema.listeningSessions.chapterId, chapterId));
				assert.equal(sessions.length, 1);
				assert.equal(sessions[0].listenedSeconds, 500);
				const stats = await db
					.select()
					.from(schema.dailyListeningStats)
					.where(eq(schema.dailyListeningStats.chapterId, chapterId));
				assert.equal(stats[0].totalSeconds, 500);
				assert.equal(stats[0].sessionsCount, 1);
			} finally {
				await db.delete(schema.books).where(eq(schema.books.id, bookId));
				await db.delete(userTable).where(eq(userTable.id, userId));
			}
		}
	);

	dbIt('never lets concurrent sessions exceed the daily credited seconds', async () => {
		const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(100);
		const { userId, userTable } = await makeUser(suffix);
		const ip = 'w8-ip-' + suffix;
		const { POST } = await import('./+server');
		const { formatDateKey } = await import('$lib/entities/analytics/stats');
		try {
			const base = Date.now() - 300_000;
			const dateKey = formatDateKey(new Date(base));
			const responses = await Promise.all(
				Array.from({ length: 4 }, (_, index) =>
					POST(
						listenRequest(userId, ip, {
							chapterId,
							listenedSeconds: 150,
							startedAt: new Date(base + index * 30_000).toISOString(),
							dateKey
						})
					)
				)
			);
			for (const response of responses) assert.equal(response.status, 200);
			const bodies = await Promise.all(responses.map((response) => response.json()));
			assert.equal(
				bodies.reduce((sum, body) => sum + body.recordedSeconds, 0),
				200
			);
			const sessions = await db
				.select()
				.from(schema.listeningSessions)
				.where(eq(schema.listeningSessions.chapterId, chapterId));
			assert.equal(totalSeconds(sessions), 200);
			const stats = await db
				.select()
				.from(schema.dailyListeningStats)
				.where(eq(schema.dailyListeningStats.chapterId, chapterId));
			assert.equal(stats[0].totalSeconds, 200);
			assert.equal(stats[0].sessionsCount, sessions.length);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(userTable).where(eq(userTable.id, userId));
		}
	});

	dbIt('reserves the anonymous hourly quota atomically across concurrent batches', async () => {
		const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(600);
		const ip = 'w8-guest-' + suffix;
		const { POST } = await import('./+server');
		const { formatDateKey } = await import('$lib/entities/analytics/stats');
		const { buildAnonymousQuotaKey } = await import('$lib/server/analytics/listen-quota');
		try {
			const now = Date.now();
			const dateKey = formatDateKey(new Date(now));
			const batch = (offsetMinutes: number, count: number) => ({
				sessions: Array.from({ length: count }, (_, index) => ({
					chapterId,
					listenedSeconds: 10,
					startedAt: new Date(now - (offsetMinutes + index) * 60_000).toISOString(),
					dateKey
				}))
			});
			const concurrent = await Promise.all([
				POST(listenRequest(null, ip, batch(1, 70))),
				POST(listenRequest(null, ip, batch(100, 70)))
			]);
			assert.deepEqual(
				concurrent.map((response) => response.status).sort(),
				[200, 429].sort((a, b) => a - b)
			);
			const winner = concurrent.find((response) => response.status === 200);
			assert.ok(winner);
			const winnerBody = await winner.json();
			assert.equal(winnerBody.accepted, 70);
			assert.equal(winnerBody.recordedSeconds, 700);

			const remaining = await POST(listenRequest(null, ip, batch(250, 50)));
			assert.equal(remaining.status, 200);
			const remainingBody = await remaining.json();
			assert.equal(remainingBody.accepted, 50);
			assert.equal(remainingBody.recordedSeconds, 500);

			const over = await POST(listenRequest(null, ip, batch(400, 1)));
			assert.equal(over.status, 429);
			const overBody = await over.json();
			assert.equal(overBody.error, 'Too many anonymous listen sessions');
			assert.ok(overBody.retryAfterSeconds >= 1 && overBody.retryAfterSeconds <= 3600);
			assert.equal(over.headers.get('retry-after'), String(overBody.retryAfterSeconds));

			const [quota] = await db
				.select()
				.from(schema.anonymousListenQuotas)
				.where(eq(schema.anonymousListenQuotas.quotaKey, buildAnonymousQuotaKey(ip)));
			assert.equal(quota?.used, 120);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db
				.delete(schema.anonymousListenQuotas)
				.where(eq(schema.anonymousListenQuotas.quotaKey, buildAnonymousQuotaKey(ip)));
		}
	});
	dbIt(
		'dedupes anonymous logical sessions with a NULL user across concurrent requests',
		async () => {
			const { db, eq, schema, suffix, bookId, chapterId } = await makeFixture(600);
			const ip = 'w8-guest-' + suffix;
			const { POST } = await import('./+server');
			const { formatDateKey } = await import('$lib/entities/analytics/stats');
			const { buildAnonymousQuotaKey } = await import('$lib/server/analytics/listen-quota');
			try {
				const startedAt = new Date(Date.now() - 60_000);
				const dateKey = formatDateKey(startedAt);
				const payload = {
					chapterId,
					listenedSeconds: 100,
					startedAt: startedAt.toISOString(),
					dateKey
				};
				const [first, second] = await Promise.all([
					POST(listenRequest(null, ip, payload)),
					POST(listenRequest(null, ip, payload))
				]);
				assert.equal(first.status, 200);
				assert.equal(second.status, 200);
				const sessions = await db
					.select()
					.from(schema.listeningSessions)
					.where(eq(schema.listeningSessions.chapterId, chapterId));
				assert.equal(sessions.length, 1);
				assert.equal(sessions[0].userId, null);
				assert.equal(sessions[0].listenedSeconds, 200);
				const stats = await db
					.select()
					.from(schema.dailyListeningStats)
					.where(eq(schema.dailyListeningStats.chapterId, chapterId));
				assert.equal(stats.length, 1);
				assert.equal(stats[0].totalSeconds, 200);
				assert.equal(stats[0].sessionsCount, 1);
			} finally {
				await db.delete(schema.books).where(eq(schema.books.id, bookId));
				await db
					.delete(schema.anonymousListenQuotas)
					.where(eq(schema.anonymousListenQuotas.quotaKey, buildAnonymousQuotaKey(ip)));
			}
		}
	);
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
