import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { registerSvelteKitEnvHooks } from '../test-env-hooks';

registerSvelteKitEnvHooks();

const hasDatabase = Boolean(process.env.DATABASE_URL);
const dbIt = (name: string, fn: () => Promise<void>) =>
	it(name, { skip: hasDatabase ? false : 'DATABASE_URL is not set' }, fn);

let ipCounter = 0;

async function callSearch(options: {
	q?: string;
	user?: { id: string; role?: string } | null;
	ip?: string;
}) {
	const { GET } = await import('./+server');
	const url = new URL('https://example.test/api/search');
	if (options.q !== undefined) url.searchParams.set('q', options.q);
	return GET({
		locals: { user: options.user ?? null },
		url,
		getClientAddress: () => options.ip ?? `search-test-ip-${++ipCounter}`
	} as never);
}

describe('GET /api/search validation', () => {
	it('rejects missing, empty and one-character queries with 400 no-store', async () => {
		for (const q of [undefined, '', '   ', 'a', '  b  ']) {
			const response = await callSearch(q === undefined ? {} : { q });
			assert.equal(response.status, 400);
			assert.equal(response.headers.get('cache-control'), 'private, no-store');
			assert.match((await response.json()).error, /минимум 2/);
		}
	});

	it('rejects a query longer than the configured limit', async () => {
		const response = await callSearch({ q: 'a'.repeat(101) });
		assert.equal(response.status, 400);
		assert.equal(response.headers.get('cache-control'), 'private, no-store');
		assert.match((await response.json()).error, /Слишком длинный/);
	});

	it('limits one client to 120 requests per minute with Retry-After', async () => {
		const ip = `search-rate-limit-${randomUUID()}`;
		for (let index = 0; index < 120; index += 1) {
			const allowed = await callSearch({ q: 'a', ip });
			assert.equal(allowed.status, 400);
		}
		const limited = await callSearch({ q: 'a', ip });
		assert.equal(limited.status, 429);
		assert.equal(limited.headers.get('retry-after'), '60');
		assert.equal(limited.headers.get('cache-control'), 'private, no-store');
	});
});

describe('GET /api/search (real route handler + PostgreSQL)', () => {
	dbIt('returns grouped public content and hides unpublished rows and locked art', async () => {
		const { db } = await import('$lib/server/db');
		const { books, chapterMoments, chapters, illustrations, listeningProgress, volumes, user } =
			await import('$lib/server/db/schema');
		const { eq } = await import('drizzle-orm');

		const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
		const token = `qsearch${suffix}`;
		const bookId = `test-search-book-${suffix}`;
		const volumeId = `test-search-vol-${suffix}`;
		const hiddenVolumeId = `test-search-hidden-vol-${suffix}`;
		const chapterId = `test-search-ch-${suffix}`;
		const hiddenChapterId = `test-search-hidden-ch-${suffix}`;
		const hiddenVolumeChapterId = `test-search-hidden-vch-${suffix}`;
		const freeIllustrationId = `test-search-free-ill-${suffix}`;
		const timedIllustrationId = `test-search-timed-ill-${suffix}`;
		const hiddenIllustrationId = `test-search-hidden-ill-${suffix}`;
		const userId = `test-search-user-${suffix}`;

		try {
			await db.insert(user).values({
				id: userId,
				name: 'Search Test',
				email: `${userId}@example.test`,
				emailVerified: true
			});
			await db.insert(books).values({ id: bookId, title: `${token} book` });
			await db.insert(volumes).values([
				{
					id: volumeId,
					bookId,
					volumeNumber: 1,
					title: `${token} volume`,
					published: true
				},
				{
					id: hiddenVolumeId,
					bookId,
					volumeNumber: 2,
					title: `${token} hidden volume`,
					published: false
				}
			]);
			await db.insert(chapters).values([
				{
					id: chapterId,
					volumeId,
					chapterNumber: 1,
					title: `${token} chapter`,
					audioUrl: 'https://example.test/audio.mp3',
					durationSeconds: 60,
					published: true
				},
				{
					id: hiddenChapterId,
					volumeId,
					chapterNumber: 2,
					title: `${token} hidden chapter`,
					audioUrl: 'https://example.test/audio.mp3',
					durationSeconds: 60,
					published: false
				},
				{
					id: hiddenVolumeChapterId,
					volumeId: hiddenVolumeId,
					chapterNumber: 1,
					title: `${token} hidden volume chapter`,
					audioUrl: 'https://example.test/audio.mp3',
					durationSeconds: 60,
					published: true
				}
			]);
			await db.insert(illustrations).values([
				{
					id: freeIllustrationId,
					volumeId,
					imageUrl: 'https://example.test/free.jpg',
					caption: `${token} free art`,
					sortOrder: 0
				},
				{
					id: timedIllustrationId,
					volumeId,
					imageUrl: 'https://example.test/timed.jpg',
					caption: `${token} timed art`,
					sortOrder: 1
				},
				{
					id: hiddenIllustrationId,
					volumeId: hiddenVolumeId,
					imageUrl: 'https://example.test/hidden.jpg',
					caption: `${token} hidden art`,
					sortOrder: 0
				}
			]);
			await db.insert(chapterMoments).values({
				chapterId,
				versionId: 'default',
				title: `${token} moment`,
				timestampSeconds: 30,
				illustrationId: timedIllustrationId
			});

			const guestResponse = await callSearch({ q: token });
			assert.equal(guestResponse.status, 200);
			assert.equal(guestResponse.headers.get('cache-control'), 'private, no-store');
			const guest = await guestResponse.json();
			assert.equal(guest.query, token);
			assert.deepEqual(
				guest.groups.map((group: { key: string }) => group.key),
				['books', 'volumes', 'chapters', 'illustrations']
			);
			const guestIds = (key: string) =>
				guest.groups
					.find((group: { key: string }) => group.key === key)
					?.items.map((item: { id: string }) => item.id) ?? [];
			assert.deepEqual(guestIds('books'), [bookId]);
			assert.deepEqual(guestIds('volumes'), [volumeId]);
			assert.deepEqual(guestIds('chapters'), [chapterId]);
			assert.deepEqual(guestIds('illustrations'), [freeIllustrationId]);
			assert.equal(JSON.stringify(guest).includes(hiddenVolumeId), false);
			assert.equal(JSON.stringify(guest).includes(hiddenChapterId), false);
			assert.equal(JSON.stringify(guest).includes(hiddenIllustrationId), false);
			const chapterItem = guest.groups.find((group: { key: string }) => group.key === 'chapters')
				.items[0];
			assert.equal(chapterItem.href, `/books/${bookId}/${volumeId}?chapter=${chapterId}`);

			// A signed-in listener without progress still does not see spoiler-locked art.
			const member = { id: userId, role: 'user' };
			const locked = await (await callSearch({ q: token, user: member })).json();
			assert.deepEqual(
				locked.groups
					.find((group: { key: string }) => group.key === 'illustrations')
					?.items.map((item: { id: string }) => item.id),
				[freeIllustrationId]
			);

			await db.insert(listeningProgress).values({
				userId,
				chapterId,
				versionId: 'default',
				progressSeconds: 29,
				isCompleted: false
			});
			const below = await (await callSearch({ q: token, user: member })).json();
			assert.deepEqual(
				below.groups
					.find((group: { key: string }) => group.key === 'illustrations')
					?.items.map((item: { id: string }) => item.id),
				[freeIllustrationId]
			);

			await db
				.update(listeningProgress)
				.set({ progressSeconds: 30 })
				.where(eq(listeningProgress.userId, userId));
			const unlocked = await (await callSearch({ q: token, user: member })).json();
			assert.deepEqual(
				unlocked.groups
					.find((group: { key: string }) => group.key === 'illustrations')
					?.items.map((item: { id: string }) => item.id),
				[freeIllustrationId, timedIllustrationId]
			);

			// Profile/notifications menu items stay hidden from guests and appear for a member; admin is admin-only.
			const guestProfile = await (await callSearch({ q: 'профиль' })).json();
			assert.equal(JSON.stringify(guestProfile).includes('"href":"/profile"'), false);
			const memberProfile = await (await callSearch({ q: 'профиль', user: member })).json();
			assert.equal(JSON.stringify(memberProfile).includes('"href":"/profile"'), true);
			const guestAdmin = await (await callSearch({ q: 'админ' })).json();
			assert.equal(JSON.stringify(guestAdmin).includes('"href":"/admin"'), false);
			const adminSearch = await (
				await callSearch({ q: 'админ', user: { id: 'search-admin', role: 'admin' } })
			).json();
			assert.equal(JSON.stringify(adminSearch).includes('"href":"/admin"'), true);
		} finally {
			await db.delete(books).where(eq(books.id, bookId));
			await db.delete(user).where(eq(user.id, userId));
		}
	});
});

after(async () => {
	if (!hasDatabase) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
});
