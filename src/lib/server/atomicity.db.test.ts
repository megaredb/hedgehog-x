import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbTest = (name: string, fn: () => Promise<void>) =>
	test(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

function unique(prefix: string): string {
	return prefix + '-' + randomUUID().slice(0, 8);
}

dbTest(
	'broadcast sync: concurrent lazy sync keeps one open segment and a stable start',
	async () => {
		const { db } = await import('$lib/server/db');
		const { and, eq, isNull } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { syncBroadcast, markBroadcastStarted, markBroadcastEnded } =
			await import('$lib/server/broadcast-state');
		const bookId = unique('w2-book');
		const volumeId = unique('w2-volume');
		const chapterId = unique('w2-chapter');
		const broadcastId = unique('w2-broadcast');
		const itemId = randomUUID();
		const now = new Date();
		const startedAt = new Date(now.getTime() - 5000);
		try {
			await db.insert(schema.books).values({ id: bookId, title: 'W2 test book' });
			await db.insert(schema.volumes).values({
				id: volumeId,
				bookId,
				title: 'W2 test volume',
				published: true
			});
			await db.insert(schema.chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'W2 test chapter',
				audioUrl: '/w2-test.mp3',
				durationSeconds: 600,
				published: false
			});
			await db.insert(schema.broadcasts).values({
				id: broadcastId,
				chapterId,
				title: 'W2 concurrency',
				scheduledStartAt: new Date(now.getTime() - 10_000),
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
				title: 'W2 test chapter',
				chapterNumber: 1,
				volumeId,
				volumeTitle: 'W2 test volume',
				bookId,
				bookTitle: 'W2 test book',
				audioUrl: '/w2-test.mp3',
				durationSeconds: 600
			});

			const results = await Promise.all(
				Array.from({ length: 8 }, () => syncBroadcast(broadcastId, now))
			);
			assert.equal(results.filter(Boolean).length, 8);
			for (const state of results) {
				assert.equal(state?.startedAt?.getTime(), startedAt.getTime());
				assert.equal(state?.currentItemId, itemId);
			}

			const openSegments = () =>
				db
					.select()
					.from(schema.broadcastTimelineSegments)
					.where(
						and(
							eq(schema.broadcastTimelineSegments.broadcastId, broadcastId),
							isNull(schema.broadcastTimelineSegments.programEndSeconds)
						)
					);
			assert.equal((await openSegments()).length, 1);

			// A repeated sync is idempotent and must not create another open segment.
			await syncBroadcast(broadcastId, now);
			assert.equal((await openSegments()).length, 1);

			// markBroadcastStarted must not overwrite an existing start timestamp.
			const lateStart = new Date(now.getTime() + 60_000);
			const afterMark = await markBroadcastStarted(broadcastId, lateStart);
			assert.equal(afterMark?.startedAt?.getTime(), startedAt.getTime());
			assert.equal((await openSegments()).length, 1);

			const endA = new Date(now.getTime() + 120_000);
			const endB = new Date(now.getTime() + 180_000);
			const [endedA, endedB] = await Promise.all([
				markBroadcastEnded(broadcastId, endA),
				markBroadcastEnded(broadcastId, endB)
			]);
			assert.ok(endedA?.endedAt);
			assert.equal(endedA?.endedAt?.getTime(), endedB?.endedAt?.getTime());
			assert.ok([endA.getTime(), endB.getTime()].includes(endedA!.endedAt!.getTime()));
			const allSegments = await db
				.select()
				.from(schema.broadcastTimelineSegments)
				.where(eq(schema.broadcastTimelineSegments.broadcastId, broadcastId));
			assert.equal(allSegments.length, 1);
			assert.notEqual(allSegments[0].programEndSeconds, null);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(schema.broadcasts).where(eq(schema.broadcasts.id, broadcastId));
		}
	}
);

dbTest('broadcast sync: concurrent host sync opens exactly one segment', async () => {
	const { db } = await import('$lib/server/db');
	const { and, eq, isNull } = await import('drizzle-orm');
	const schema = await import('$lib/server/db/schema');
	const { syncBroadcast } = await import('$lib/server/broadcast-state');
	const hostUserId = unique('w2-host');
	const bookId = unique('w2-book');
	const volumeId = unique('w2-volume');
	const chapterId = unique('w2-chapter');
	const broadcastId = unique('w2-broadcast');
	const itemId = randomUUID();
	const now = new Date();
	const startedAt = new Date(now.getTime() - 5000);
	try {
		await db.insert(schema.user).values({
			id: hostUserId,
			name: 'W2 Host',
			email: hostUserId + '@example.test',
			emailVerified: true
		});
		await db.insert(schema.books).values({ id: bookId, title: 'W2 host test book' });
		await db.insert(schema.volumes).values({
			id: volumeId,
			bookId,
			title: 'W2 host test volume',
			published: true
		});
		await db.insert(schema.chapters).values({
			id: chapterId,
			volumeId,
			chapterNumber: 1,
			title: 'W2 host test chapter',
			audioUrl: '/w2-host.mp3',
			durationSeconds: 600,
			published: true
		});
		await db.insert(schema.broadcasts).values({
			id: broadcastId,
			chapterId,
			title: 'W2 host concurrency',
			scheduledStartAt: new Date(now.getTime() - 10_000),
			startedAt,
			hostUserId,
			playbackPositionSeconds: 12,
			playbackUpdatedAt: new Date(now.getTime() - 3000),
			playbackPlaying: true,
			playbackRate: 1,
			saveRecording: false,
			autoStart: false
		});
		await db.insert(schema.broadcastItems).values({
			id: itemId,
			broadcastId,
			position: 0,
			chapterId,
			versionId: 'default',
			title: 'W2 host test chapter',
			chapterNumber: 1,
			volumeId,
			volumeTitle: 'W2 host test volume',
			bookId,
			bookTitle: 'W2 host test book',
			audioUrl: '/w2-host.mp3',
			durationSeconds: 600
		});

		const results = await Promise.all(
			Array.from({ length: 8 }, () => syncBroadcast(broadcastId, now))
		);
		assert.equal(results.filter(Boolean).length, 8);
		for (const state of results) {
			assert.equal(state?.startedAt?.getTime(), startedAt.getTime());
			assert.equal(state?.currentItemId, itemId);
			assert.ok(
				(state?.segments ?? []).filter((segment) => segment.programEndSeconds === null).length <= 1
			);
		}
		const open = await db
			.select()
			.from(schema.broadcastTimelineSegments)
			.where(
				and(
					eq(schema.broadcastTimelineSegments.broadcastId, broadcastId),
					isNull(schema.broadcastTimelineSegments.programEndSeconds)
				)
			);
		assert.equal(open.length, 1);
	} finally {
		await db.delete(schema.books).where(eq(schema.books.id, bookId));
		await db.delete(schema.user).where(eq(schema.user.id, hostUserId));
	}
});

dbTest(
	'host playback controls: concurrent rate changes keep timeline segments consistent',
	async () => {
		const { db } = await import('$lib/server/db');
		const { and, eq, isNull } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { setBroadcastPlayback, setBroadcastPlaybackRate } =
			await import('$lib/server/broadcast-host');
		const hostUserId = unique('w2-host');
		const bookId = unique('w2-book');
		const volumeId = unique('w2-volume');
		const chapterId = unique('w2-chapter');
		const broadcastId = unique('w2-broadcast');
		const itemId = randomUUID();
		const now = new Date();
		try {
			await db.insert(schema.user).values({
				id: hostUserId,
				name: 'W2 Rate Host',
				email: hostUserId + '@example.test',
				emailVerified: true
			});
			await db.insert(schema.books).values({ id: bookId, title: 'W2 rate test book' });
			await db.insert(schema.volumes).values({
				id: volumeId,
				bookId,
				title: 'W2 rate test volume',
				published: true
			});
			await db.insert(schema.chapters).values({
				id: chapterId,
				volumeId,
				chapterNumber: 1,
				title: 'W2 rate test chapter',
				audioUrl: '/w2-rate.mp3',
				durationSeconds: 600,
				published: true
			});
			await db.insert(schema.broadcasts).values({
				id: broadcastId,
				chapterId,
				title: 'W2 host rate concurrency',
				scheduledStartAt: new Date(now.getTime() - 10_000),
				startedAt: new Date(now.getTime() - 5000),
				hostUserId,
				playbackPositionSeconds: 12,
				playbackUpdatedAt: new Date(now.getTime() - 1000),
				playbackPlaying: true,
				playbackRate: 1,
				saveRecording: false,
				autoStart: false
			});
			await db.insert(schema.broadcastItems).values({
				id: itemId,
				broadcastId,
				position: 0,
				chapterId,
				versionId: 'default',
				title: 'W2 rate test chapter',
				chapterNumber: 1,
				volumeId,
				volumeTitle: 'W2 rate test volume',
				bookId,
				bookTitle: 'W2 rate test book',
				audioUrl: '/w2-rate.mp3',
				durationSeconds: 600
			});

			const rateResults = await Promise.all([
				setBroadcastPlaybackRate(broadcastId, 1.5, now),
				setBroadcastPlaybackRate(broadcastId, 1.5, now),
				setBroadcastPlaybackRate(broadcastId, 1.5, now)
			]);
			for (const state of rateResults) {
				assert.equal(state?.playbackRate, 1.5);
			}
			const segments = await db
				.select()
				.from(schema.broadcastTimelineSegments)
				.where(eq(schema.broadcastTimelineSegments.broadcastId, broadcastId));
			assert.equal(segments.filter((segment) => segment.programEndSeconds === null).length, 1);
			assert.equal(segments.length, 2);
			const open = await db
				.select()
				.from(schema.broadcastTimelineSegments)
				.where(
					and(
						eq(schema.broadcastTimelineSegments.broadcastId, broadcastId),
						isNull(schema.broadcastTimelineSegments.programEndSeconds)
					)
				);
			assert.equal(open.length, 1);
			assert.equal(open[0].playbackRate, 1.5);

			// Pausing through the host control closes the open segment without opening another one.
			const paused = await setBroadcastPlayback(broadcastId, 30, false, now);
			assert.equal(paused?.playbackPlaying, false);
			const afterPause = await db
				.select()
				.from(schema.broadcastTimelineSegments)
				.where(eq(schema.broadcastTimelineSegments.broadcastId, broadcastId));
			assert.equal(afterPause.length, 2);
			assert.equal(afterPause.filter((segment) => segment.programEndSeconds === null).length, 0);
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(schema.user).where(eq(schema.user.id, hostUserId));
		}
	}
);

dbTest(
	'admin moments: approve clamps timecode and moderation updates are conditional',
	async () => {
		const { db } = await import('$lib/server/db');
		const { and, eq } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { actions } = await import('../../routes/admin/moments/+page.server');
		const suffix = randomUUID().slice(0, 8);
		const bookId = 'w2m-book-' + suffix;
		const volumeId = 'w2m-volume-' + suffix;
		const chapterId = 'w2m-chapter-' + suffix;
		const chapter2Id = 'w2m-chapter2-' + suffix;
		const versionId = 'w2m-ver-' + suffix;
		const submitterId = 'w2m-user-' + suffix;
		const adminId = 'w2m-admin-' + suffix;
		const locals = { user: { id: adminId, role: 'admin' } };
		const call = async (action: 'approve' | 'reject', fields: Record<string, string>) => {
			const form = new FormData();
			for (const [key, value] of Object.entries(fields)) form.set(key, value);
			const request = new Request('http://localhost/admin/moments?/' + action, {
				method: 'POST',
				body: form
			});
			const handlers = actions as unknown as Record<
				string,
				(event: { locals: typeof locals; request: Request }) => Promise<unknown>
			>;
			const raw = (await handlers[action]({ locals, request })) as {
				status?: number;
				success?: boolean;
			};
			if (raw && typeof raw.status === 'number')
				return { kind: 'fail' as const, status: raw.status };
			return { kind: 'ok' as const };
		};
		try {
			await db.insert(schema.user).values([
				{
					id: submitterId,
					name: 'W2 Moments User',
					email: submitterId + '@example.test',
					emailVerified: true
				},
				{
					id: adminId,
					name: 'W2 Moments Admin',
					email: adminId + '@example.test',
					emailVerified: true,
					role: 'admin'
				}
			]);
			await db.insert(schema.books).values({ id: bookId, title: 'W2 moments book' });
			await db.insert(schema.volumes).values({ id: volumeId, bookId, title: 'W2 moments volume' });
			await db.insert(schema.chapters).values([
				{
					id: chapterId,
					volumeId,
					chapterNumber: 1,
					title: 'W2 moments chapter',
					audioUrl: '/m.mp3',
					durationSeconds: 100
				},
				{
					id: chapter2Id,
					volumeId,
					chapterNumber: 2,
					title: 'W2 moments chapter 2',
					audioUrl: '/m2.mp3',
					durationSeconds: 50
				}
			]);
			await db.insert(schema.audioVersions).values({ id: versionId, label: 'Named' });
			await db.insert(schema.chapterAudioVersions).values({
				id: chapterId + ':' + versionId,
				chapterId,
				versionId,
				title: 'Named',
				audioUrl: '/named.mp3',
				durationSeconds: 40,
				chapterStart: 0,
				chapterEnd: 40
			});

			// Create approval clamps an out-of-range timecode to the chapter duration.
			const subA = randomUUID();
			await db.insert(schema.momentSubmissions).values({
				id: subA,
				userId: submitterId,
				chapterId,
				title: 'Original A',
				timestampSeconds: 500,
				action: 'create',
				status: 'pending'
			});
			const resA = await call('approve', {
				id: subA,
				title: 'Approved A',
				timestampSeconds: '999'
			});
			assert.equal(resA.kind, 'ok');
			const [afterA] = await db
				.select()
				.from(schema.momentSubmissions)
				.where(eq(schema.momentSubmissions.id, subA));
			assert.equal(afterA.status, 'approved');
			assert.equal(afterA.timestampSeconds, 100);
			const momentA = await db
				.select()
				.from(schema.chapterMoments)
				.where(
					and(
						eq(schema.chapterMoments.chapterId, chapterId),
						eq(schema.chapterMoments.title, 'Approved A')
					)
				);
			assert.equal(momentA.length, 1);
			assert.equal(momentA[0].timestampSeconds, 100);

			// Named audio version duration wins over the chapter duration, as in momentSave.
			const subB = randomUUID();
			await db.insert(schema.momentSubmissions).values({
				id: subB,
				userId: submitterId,
				chapterId,
				versionId,
				title: 'Original B',
				timestampSeconds: 500,
				action: 'create',
				status: 'pending'
			});
			const resB = await call('approve', {
				id: subB,
				title: 'Approved B',
				timestampSeconds: '999'
			});
			assert.equal(resB.kind, 'ok');
			const momentB = await db
				.select()
				.from(schema.chapterMoments)
				.where(
					and(
						eq(schema.chapterMoments.chapterId, chapterId),
						eq(schema.chapterMoments.title, 'Approved B')
					)
				);
			assert.equal(momentB.length, 1);
			assert.equal(momentB[0].timestampSeconds, 40);

			// Update without targetMomentId fails and rolls back the approved claim.
			const subC = randomUUID();
			await db.insert(schema.momentSubmissions).values({
				id: subC,
				userId: submitterId,
				chapterId,
				title: 'Original C',
				timestampSeconds: 10,
				action: 'update',
				targetMomentId: null,
				status: 'pending'
			});
			const resC = await call('approve', {
				id: subC,
				title: 'Approved C',
				timestampSeconds: '20'
			});
			assert.equal(resC.kind, 'fail');
			assert.equal(resC.status, 400);
			const [afterC] = await db
				.select()
				.from(schema.momentSubmissions)
				.where(eq(schema.momentSubmissions.id, subC));
			assert.equal(afterC.status, 'pending');
			assert.equal(
				(
					await db
						.select()
						.from(schema.chapterMoments)
						.where(eq(schema.chapterMoments.title, 'Approved C'))
				).length,
				0
			);

			// A target from another chapter affects zero rows: approval must roll back, target untouched.
			const otherMomentId = randomUUID();
			await db.insert(schema.chapterMoments).values({
				id: otherMomentId,
				chapterId: chapter2Id,
				title: 'Other chapter moment',
				timestampSeconds: 5,
				versionId: 'default',
				sortOrder: 0
			});
			const subD = randomUUID();
			await db.insert(schema.momentSubmissions).values({
				id: subD,
				userId: submitterId,
				chapterId,
				title: 'Original D',
				timestampSeconds: 10,
				action: 'update',
				targetMomentId: otherMomentId,
				status: 'pending'
			});
			const resD = await call('approve', {
				id: subD,
				title: 'Approved D',
				timestampSeconds: '20'
			});
			assert.equal(resD.kind, 'fail');
			assert.equal(resD.status, 400);
			const [afterD] = await db
				.select()
				.from(schema.momentSubmissions)
				.where(eq(schema.momentSubmissions.id, subD));
			assert.equal(afterD.status, 'pending');
			const [otherAfter] = await db
				.select()
				.from(schema.chapterMoments)
				.where(eq(schema.chapterMoments.id, otherMomentId));
			assert.equal(otherAfter.title, 'Other chapter moment');
			assert.equal(otherAfter.timestampSeconds, 5);

			// Approve and reject race: one conditional UPDATE wins, the other gets a 400 and cannot overwrite.
			const subE = randomUUID();
			await db.insert(schema.momentSubmissions).values({
				id: subE,
				userId: submitterId,
				chapterId,
				title: 'Original Race',
				timestampSeconds: 10,
				action: 'create',
				status: 'pending'
			});
			const [resE1, resE2] = await Promise.all([
				call('approve', { id: subE, title: 'W2 Race Approved', timestampSeconds: '25' }),
				call('reject', { id: subE, reviewComment: 'race reject' })
			]);
			assert.deepEqual([resE1.kind, resE2.kind].sort(), ['fail', 'ok']);
			const failed = [resE1, resE2].find((result) => result.kind === 'fail');
			assert.equal(failed?.status, 400);
			const [afterE] = await db
				.select()
				.from(schema.momentSubmissions)
				.where(eq(schema.momentSubmissions.id, subE));
			assert.ok(afterE.status === 'approved' || afterE.status === 'rejected');
			const raceMoments = await db
				.select()
				.from(schema.chapterMoments)
				.where(
					and(
						eq(schema.chapterMoments.chapterId, chapterId),
						eq(schema.chapterMoments.title, 'W2 Race Approved')
					)
				);
			assert.equal(raceMoments.length, afterE.status === 'approved' ? 1 : 0);
			if (afterE.status === 'approved') {
				const lateReject = await call('reject', { id: subE, reviewComment: 'late reject' });
				assert.equal(lateReject.kind, 'fail');
				assert.equal(lateReject.status, 400);
				const [finalE] = await db
					.select()
					.from(schema.momentSubmissions)
					.where(eq(schema.momentSubmissions.id, subE));
				assert.equal(finalE.status, 'approved');
				assert.equal(finalE.reviewComment, null);
			}
		} finally {
			await db.delete(schema.books).where(eq(schema.books.id, bookId));
			await db.delete(schema.audioVersions).where(eq(schema.audioVersions.id, versionId));
			await db
				.delete(schema.momentSubmissions)
				.where(eq(schema.momentSubmissions.userId, submitterId));
			await db
				.delete(schema.chapterMoments)
				.where(eq(schema.chapterMoments.createdBy, submitterId));
			await db.delete(schema.user).where(eq(schema.user.id, submitterId));
			await db.delete(schema.user).where(eq(schema.user.id, adminId));
		}
	}
);

test('normalizeGrantIdempotencyKey: trims, bounds and hashes stably', async () => {
	const { normalizeGrantIdempotencyKey } = await import('$lib/server/subscriptions/entitlement');
	assert.equal(normalizeGrantIdempotencyKey('  key  '), 'key');
	assert.equal(normalizeGrantIdempotencyKey('   '), null);
	assert.equal(normalizeGrantIdempotencyKey(null), null);
	const longKey = 'x'.repeat(200);
	const normalized = normalizeGrantIdempotencyKey(longKey);
	assert.ok(normalized);
	assert.ok(normalized.length <= 128);
	assert.equal(normalized, normalizeGrantIdempotencyKey(' ' + longKey + ' '));
	assert.notEqual(normalized, normalizeGrantIdempotencyKey('y' + longKey));
});

dbTest(
	'grantManual: idempotency is scoped by user and operation, replays do not grant twice',
	async () => {
		const { db } = await import('$lib/server/db');
		const { and, eq, inArray } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { grantManual } = await import('$lib/server/subscriptions/entitlement');
		const suffix = randomUUID().slice(0, 8);
		const ids = {
			a: 'w2-grant-a-' + suffix,
			b: 'w2-grant-b-' + suffix,
			c: 'w2-grant-c-' + suffix
		};
		const now = new Date();
		try {
			await db.insert(schema.user).values(
				Object.entries(ids).map(([label, id]) => ({
					id,
					name: 'W2 Grant ' + label,
					email: id + '@example.test',
					emailVerified: true
				}))
			);

			const key = 'w2-key-' + suffix;
			const firstA = await grantManual({
				userId: ids.a,
				adminUserId: null,
				days: 10,
				amountRub: 100,
				pricePerDay: 10,
				idempotencyKey: key,
				now
			});
			assert.equal(firstA.replayed, false);
			assert.equal(firstA.days, 10);
			assert.equal(firstA.amountRub, 100);

			// The same client key for another user must grant that user instead of replaying A's row.
			const firstB = await grantManual({
				userId: ids.b,
				adminUserId: null,
				days: 20,
				amountRub: 200,
				pricePerDay: 10,
				idempotencyKey: key,
				now
			});
			assert.equal(firstB.replayed, false);
			assert.equal(firstB.days, 20);
			assert.equal(firstB.amountRub, 200);
			const [recordA] = await db
				.select()
				.from(schema.subscriptions)
				.where(eq(schema.subscriptions.userId, ids.a));
			const [recordB] = await db
				.select()
				.from(schema.subscriptions)
				.where(eq(schema.subscriptions.userId, ids.b));
			assert.equal(recordA.manualExpiresAt?.getTime(), firstA.expiresAt?.getTime());
			assert.equal(recordB.manualExpiresAt?.getTime(), firstB.expiresAt?.getTime());
			assert.notEqual(recordA.manualExpiresAt?.getTime(), recordB.manualExpiresAt?.getTime());

			// Repeating A's key replays the original result and does not extend the subscription.
			const replayA = await grantManual({
				userId: ids.a,
				adminUserId: null,
				days: 10,
				amountRub: 100,
				pricePerDay: 10,
				idempotencyKey: key,
				now: new Date(now.getTime() + 3 * 86_400_000)
			});
			assert.equal(replayA.replayed, true);
			assert.equal(replayA.days, 10);
			assert.equal(replayA.amountRub, 100);
			assert.equal(replayA.expiresAt?.getTime(), firstA.expiresAt?.getTime());
			assert.equal(replayA.isLifetime, false);
			const [afterReplayA] = await db
				.select()
				.from(schema.subscriptions)
				.where(eq(schema.subscriptions.userId, ids.a));
			assert.equal(afterReplayA.manualExpiresAt?.getTime(), firstA.expiresAt?.getTime());

			const eventsA = await db
				.select()
				.from(schema.subscriptionEvents)
				.where(
					and(
						eq(schema.subscriptionEvents.userId, ids.a),
						eq(schema.subscriptionEvents.type, 'grant')
					)
				);
			assert.equal(eventsA.length, 1);
			assert.equal(eventsA[0].idempotencyKey, key);
			const ledgerA = await db
				.select()
				.from(schema.donationLedger)
				.where(eq(schema.donationLedger.userId, ids.a));
			const ledgerB = await db
				.select()
				.from(schema.donationLedger)
				.where(eq(schema.donationLedger.userId, ids.b));
			assert.equal(ledgerA.length, 1);
			assert.equal(ledgerB.length, 1);
			assert.notEqual(ledgerA[0].idempotencyKey, key);
			assert.notEqual(ledgerA[0].idempotencyKey, ledgerB[0].idempotencyKey);

			// Idempotency also covers grants without an amount (days/lifetime mode).
			const keyDays = 'w2-days-' + suffix;
			const daysC = await grantManual({
				userId: ids.c,
				adminUserId: null,
				days: 5,
				pricePerDay: 10,
				idempotencyKey: keyDays,
				now
			});
			assert.equal(daysC.replayed, false);
			assert.equal(daysC.amountRub, null);
			const replayC = await grantManual({
				userId: ids.c,
				adminUserId: null,
				days: 5,
				pricePerDay: 10,
				idempotencyKey: keyDays,
				now: new Date(now.getTime() + 2 * 86_400_000)
			});
			assert.equal(replayC.replayed, true);
			assert.equal(replayC.days, 5);
			assert.equal(replayC.expiresAt?.getTime(), daysC.expiresAt?.getTime());
			const [recordC] = await db
				.select()
				.from(schema.subscriptions)
				.where(eq(schema.subscriptions.userId, ids.c));
			assert.equal(recordC.manualExpiresAt?.getTime(), daysC.expiresAt?.getTime());
			const eventsC = await db
				.select()
				.from(schema.subscriptionEvents)
				.where(eq(schema.subscriptionEvents.userId, ids.c));
			assert.equal(eventsC.filter((event) => event.type === 'grant').length, 1);

			// B reusing C's key gets its own grant (user scoping) and extends its own expiry.
			const daysB = await grantManual({
				userId: ids.b,
				adminUserId: null,
				days: 3,
				pricePerDay: 10,
				idempotencyKey: keyDays,
				now
			});
			assert.equal(daysB.replayed, false);
			assert.equal(daysB.days, 3);
			assert.ok(daysB.expiresAt && firstB.expiresAt);
			assert.ok(daysB.expiresAt.getTime() > firstB.expiresAt.getTime());
		} finally {
			const allIds = Object.values(ids);
			await db.delete(schema.donationLedger).where(inArray(schema.donationLedger.userId, allIds));
			await db.delete(schema.user).where(inArray(schema.user.id, allIds));
		}
	}
);

dbTest(
	'subscription access: broadcastCreateAll never revives source-only or expired access',
	async () => {
		const { db } = await import('$lib/server/db');
		const { inArray } = await import('drizzle-orm');
		const schema = await import('$lib/server/db/schema');
		const { canCreateCommunityBroadcast } = await import('$lib/server/subscription-access');
		const { grantManual, recordSourceState, getSubscriptionSummary } =
			await import('$lib/server/subscriptions/entitlement');
		const { loadFeatureSettings, saveFeatureSettings, invalidateFeatureSettingsCache } =
			await import('$lib/server/site-settings');
		const originalFeatures = await loadFeatureSettings(true);
		const suffix = randomUUID().slice(0, 8);
		const ids = {
			fresh: 'w2-access-fresh-' + suffix,
			sourceOnly: 'w2-access-source-' + suffix,
			sourceRow: 'w2-access-row-' + suffix,
			expired: 'w2-access-expired-' + suffix
		};
		try {
			await db.insert(schema.user).values(
				Object.entries(ids).map(([label, id]) => ({
					id,
					name: 'W2 Access ' + label,
					email: id + '@example.test',
					emailVerified: true
				}))
			);
			await saveFeatureSettings({ ...originalFeatures, broadcastCreateAll: true });
			invalidateFeatureSettingsCache();

			assert.equal(await canCreateCommunityBroadcast(ids.fresh, 'user'), true);
			assert.equal(await canCreateCommunityBroadcast(ids.fresh, 'admin'), true);
			assert.equal(await canCreateCommunityBroadcast(ids.fresh, 'author'), true);

			// Source-only subscription: active in Telegram, then membership ends. No subscriptions row exists.
			await recordSourceState({
				userId: ids.sourceOnly,
				provider: 'telegram',
				externalId: 'tg-' + suffix,
				active: true
			});
			assert.equal(await canCreateCommunityBroadcast(ids.sourceOnly, 'user'), true);
			await recordSourceState({
				userId: ids.sourceOnly,
				provider: 'telegram',
				externalId: 'tg-' + suffix,
				active: false
			});
			const sourceSummary = await getSubscriptionSummary(ids.sourceOnly);
			assert.equal(sourceSummary.active, false);
			assert.equal(await canCreateCommunityBroadcast(ids.sourceOnly, 'user'), false);

			// Even a legacy inactive source row without events counts as subscription history.
			await db.insert(schema.subscriptionSources).values({
				userId: ids.sourceRow,
				provider: 'discord',
				externalId: 'dc-' + suffix,
				active: false
			});
			assert.equal(await canCreateCommunityBroadcast(ids.sourceRow, 'user'), false);

			await grantManual({
				userId: ids.expired,
				adminUserId: null,
				days: 1,
				pricePerDay: 10,
				now: new Date(Date.now() - 10 * 86_400_000)
			});
			assert.equal((await getSubscriptionSummary(ids.expired)).active, false);
			assert.equal(await canCreateCommunityBroadcast(ids.expired, 'user'), false);

			// With the toggle disabled only an active subscription/admin can host.
			await saveFeatureSettings({ ...originalFeatures, broadcastCreateAll: false });
			invalidateFeatureSettingsCache();
			assert.equal(await canCreateCommunityBroadcast(ids.fresh, 'user'), false);
		} finally {
			await saveFeatureSettings(originalFeatures);
			invalidateFeatureSettingsCache();
			await db.delete(schema.user).where(inArray(schema.user.id, Object.values(ids)));
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
