import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, closeDatabase } from '$lib/server/db';
import { siteSettings } from '$lib/server/db/schema';
import { createSettingsCache } from '$lib/server/settings-cache';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

describe('settings cache persistence', () => {
	dbIt('reads and writes site_settings rows through the shared cache', async () => {
		const key = 'w8-cache-' + randomUUID().slice(0, 8);
		const create = () =>
			createSettingsCache<{ n: number }>({
				key,
				normalize: (value) => ({ n: Number((value as { n?: number } | null)?.n ?? 0) }),
				fallback: () => ({ n: -1 }),
				clone: (value) => ({ ...value })
			});
		try {
			const first = create();
			assert.deepEqual(await first.load(), { n: -1 });
			await first.save({ n: 3 });
			const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).limit(1);
			assert.deepEqual(row?.value, { n: 3 });

			// A fresh cache instance (another process) sees the persisted row.
			const second = create();
			assert.deepEqual(await second.load(), { n: 3 });
			await db
				.update(siteSettings)
				.set({ value: { n: 8 } })
				.where(eq(siteSettings.key, key));
			assert.deepEqual(await second.load(), { n: 3 });
			assert.deepEqual(await second.load(true), { n: 8 });
			second.invalidate();
			assert.deepEqual(await second.load(), { n: 8 });
		} finally {
			await db.delete(siteSettings).where(eq(siteSettings.key, key));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	await closeDatabase();
});
