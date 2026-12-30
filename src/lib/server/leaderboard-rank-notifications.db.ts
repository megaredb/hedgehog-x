import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { closeTestDatabase } from '$lib/server/db/test-close';

const hasDatabase = Boolean(process.env.DATABASE_URL);

test(
	'leaderboard notifications respect the dedicated preference switch',
	{ skip: hasDatabase ? false : 'DATABASE_URL is not set' },
	async () => {
		const { db } = await import('$lib/server/db');
		const { notifications, user, userPreferences } = await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');
		const { sendLeaderboardNotificationToUser } = await import('$lib/server/notifications');
		const id = 'test-leaderboard-notify-' + Date.now();
		const key = 'test-leaderboard-' + Date.now();
		try {
			await db
				.insert(user)
				.values({ id, name: 'Leaderboard notification test', email: `${id}@example.test` });
			const sentDefault = await sendLeaderboardNotificationToUser({
				userId: id,
				title: 'Test leaderboard rank',
				body: 'Default preference test',
				dedupeKey: key + '-default'
			});
			assert.equal(sentDefault, 1);

			await db.insert(userPreferences).values({
				userId: id,
				leaderboardNotifications: false,
				systemNotifications: false
			});
			const sentDisabled = await sendLeaderboardNotificationToUser({
				userId: id,
				title: 'Test leaderboard rank disabled',
				body: 'Should not be created',
				dedupeKey: key + '-disabled'
			});
			assert.equal(sentDisabled, 0);

			await db
				.update(userPreferences)
				.set({ leaderboardNotifications: true })
				.where(eq(userPreferences.userId, id));
			const sentEnabled = await sendLeaderboardNotificationToUser({
				userId: id,
				title: 'Test leaderboard rank enabled',
				body: 'Should be created independently of systemNotifications',
				dedupeKey: key + '-enabled'
			});
			assert.equal(sentEnabled, 1);

			const rows = await db
				.select({ dedupeKey: notifications.dedupeKey })
				.from(notifications)
				.where(eq(notifications.userId, id));
			assert.deepEqual(
				rows.map((row) => row.dedupeKey).sort(),
				[key + '-default', key + '-enabled'].sort()
			);
		} finally {
			await db.delete(notifications).where(eq(notifications.userId, id));
			await db.delete(userPreferences).where(eq(userPreferences.userId, id));
			await db.delete(user).where(eq(user.id, id));
		}
	}
);

after(closeTestDatabase);
