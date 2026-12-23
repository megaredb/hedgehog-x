import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'presence: heartbeats persist in PostgreSQL, expire by TTL and merge anonymous identity on sign-in',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const {
			getPresenceSummary,
			getRegisteredPresence,
			presenceEntryCount,
			resetPresence,
			touchPresence
		} = await import('$lib/server/presence');
		const { PRESENCE_TTL_MS } = await import('$lib/shared/lib/presence');
		const now = Date.now();
		try {
			await resetPresence();
			await touchPresence({
				anonymousId: 'db-anon-1',
				clientId: 'tab-1',
				track: { title: 'Глава 1', kind: 'chapter', isPlaying: false },
				now
			});
			await touchPresence({
				anonymousId: 'db-anon-1',
				clientId: 'tab-2',
				track: { title: 'Глава 1', kind: 'chapter', isPlaying: true },
				now: now + 100
			});
			assert.deepEqual(await getPresenceSummary(now + 200), {
				total: 1,
				registered: 0,
				listening: 1
			});
			assert.equal(await presenceEntryCount(now + 200), 2);

			await touchPresence({
				userId: 'db-user-1',
				anonymousId: 'db-anon-1',
				clientId: 'tab-1',
				track: { title: 'Глава 2', kind: 'chapter', isPlaying: true },
				now: now + 300
			});
			assert.deepEqual(await getPresenceSummary(now + 400), {
				total: 1,
				registered: 1,
				listening: 1
			});
			const users = await getRegisteredPresence(now + 400);
			assert.equal(users['db-user-1']?.listening, true);
			assert.equal(users['db-user-1']?.track?.title, 'Глава 2');
			assert.equal(await presenceEntryCount(now + 400), 1);

			// Fresh rows survive a restart (they live in the DB), stale rows expire.
			assert.equal((await getPresenceSummary(now + PRESENCE_TTL_MS - 1)).total, 1);
			assert.equal((await getPresenceSummary(now + PRESENCE_TTL_MS + 1_000)).total, 0);
			assert.equal(await presenceEntryCount(now + PRESENCE_TTL_MS + 1_000), 0);
		} finally {
			await resetPresence();
		}
	}
);

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
