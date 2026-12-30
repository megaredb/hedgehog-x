import { test, expect, type Page } from '@playwright/test';
import postgres from 'postgres';
import {
	addAdminSessionCookie,
	findAdminSession,
	type AdminSession
} from './support/admin-session';

/**
 * Гайд по сайту: автостарт после входа, 25 шагов, подсветка реальных
 * элементов, переходы, поиск, плеер, моменты, PWA, уведомления/Telegram,
 * поддержка, привязка TON-кошелька и модалка Boosty с QR-кодом.
 */
/**
 * Гайд по сайту: автостарт после входа, 48 шагов — обход всех пунктов главного меню
 * и их страниц, подсветка реальных элементов, press-эффект на пунктах меню,
 * поиск, плеер, моменты, PWA, уведомления/Telegram, поддержка, кошелёк и Boosty.
 */
const STEP_IDS = [
	'welcome',
	'search',
	'searchResults',
	'menuHome',
	'home',
	'menuCatalog',
	'catalog',
	'book',
	'volume',
	'chapters',
	'player',
	'preciseSeek',
	'moments',
	'chapterDownload',
	'menuBroadcasts',
	'broadcasts',
	'menuBookmarks',
	'bookmarks',
	'menuHistory',
	'history',
	'menuDownloads',
	'downloads',
	'menuNotifications',
	'notifications',
	'menuCommunity',
	'community',
	'menuSupport',
	'support',
	'walletLink',
	'boosty',
	'telegramQr',
	'menuDonors',
	'donors',
	'menuAbout',
	'about',
	'menuSubscription',
	'subscription',
	'menuAdmin',
	'admin',
	'menuProfile',
	'profile',
	'menuMore',
	'menuSettings',
	'settings',
	'notificationSettings',
	'pwa',
	'menuFeedback',
	'finale'
] as const;

const PATH_PATTERNS: Record<(typeof STEP_IDS)[number], RegExp> = {
	welcome: /\/books$/,
	search: /\/books$/,
	searchResults: /\/books$/,
	menuHome: /\/books$/,
	home: /\/$/,
	menuCatalog: /\/$/,
	catalog: /\/books$/,
	book: /\/books\/[^/]+$/,
	volume: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	chapters: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	player: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	preciseSeek: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	moments: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	chapterDownload: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	menuBroadcasts: /\/books\/[^/]+\/[^/]+(?:\?.*)?$/,
	broadcasts: /\/broadcasts$/,
	menuBookmarks: /\/broadcasts$/,
	bookmarks: /\/bookmarks$/,
	menuHistory: /\/bookmarks$/,
	history: /\/history$/,
	menuDownloads: /\/history$/,
	downloads: /\/downloads$/,
	menuNotifications: /\/downloads$/,
	notifications: /\/notifications$/,
	menuCommunity: /\/notifications$/,
	community: /\/community$/,
	menuSupport: /\/community$/,
	support: /\/support$/,
	walletLink: /\/support$/,
	boosty: /\/support$/,
	telegramQr: /\/support$/,
	menuDonors: /\/support$/,
	donors: /\/donors$/,
	menuAbout: /\/donors$/,
	about: /\/about$/,
	menuSubscription: /\/about$/,
	subscription: /\/subscription$/,
	menuAdmin: /\/subscription$/,
	admin: /\/admin$/,
	menuProfile: /\/admin$/,
	profile: /\/profile$/,
	menuMore: /\/profile$/,
	menuSettings: /\/profile$/,
	settings: /\/settings$/,
	notificationSettings: /\/settings\?section=notifications$/,
	pwa: /\/settings\?section=storage$/,
	menuFeedback: /\/settings\?section=storage$/,
	finale: /\/settings\?section=storage$/
};

function panel(page: Page) {
	return page.locator('[data-guide-panel]');
}

function boxesOverlap(
	a: { x: number; y: number; width: number; height: number } | null,
	b: { x: number; y: number; width: number; height: number } | null
): boolean {
	if (!a || !b) return false;
	return !(
		a.x + a.width <= b.x ||
		b.x + b.width <= a.x ||
		a.y + a.height <= b.y ||
		b.y + b.height <= a.y
	);
}

async function openGuide(page: Page): Promise<void> {
	await page.goto('/books', { waitUntil: 'domcontentloaded' });
	// Auto-start runs after hydration; give the effect a beat before deciding whether to open it manually.
	await page.waitForTimeout(600);
	if ((await panel(page).count()) > 0) {
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'welcome');
		return;
	}
	await page.getByRole('button', { name: 'Другое', exact: true }).first().click();
	await page.getByRole('button', { name: 'Пройти гайд', exact: true }).click();
	await expect(panel(page)).toBeVisible();
	await expect(panel(page)).toHaveAttribute('data-guide-step', 'welcome');
}

test.describe('Гайд по сайту', () => {
	let session: AdminSession | null = null;
	let skipReason = 'admin-сессия ещё не проверена';
	let sql: ReturnType<typeof postgres> | null = null;
	let originalGuideCompletedAt: string | null = null;

	test.beforeAll(async () => {
		const lookup = await findAdminSession();
		session = lookup.session;
		skipReason = lookup.reason;
		if (!session) return;
		try {
			sql = postgres(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '', {
				max: 1,
				connect_timeout: 5,
				idle_timeout: 5
			});
			const [row] = await sql<{ guide: string | null }[]>`
				select guide_completed_at::text as guide from "user" where id = ${session.userId}
			`;
			originalGuideCompletedAt = row?.guide ?? null;
			await sql`update "user" set guide_completed_at = null where id = ${session.userId}`;
		} catch (error) {
			await sql?.end({ timeout: 2 }).catch(() => {});
			sql = null;
			session = null;
			skipReason = `не удалось подготовить guide_completed_at: ${String(error)}`;
		}
	});

	test.beforeEach(async ({ context }) => {
		test.skip(!session, skipReason);
		if (session) await addAdminSessionCookie(context, session);
	});

	test.afterAll(async () => {
		if (sql && session) {
			await sql`update "user" set guide_completed_at = ${originalGuideCompletedAt} where id = ${session.userId}`;
		}
		await sql?.end({ timeout: 2 }).catch(() => {});
	});

	async function guideCompletedInDb(): Promise<boolean> {
		if (!sql || !session) return false;
		const [row] = await sql<{ completed: boolean }[]>`
			select guide_completed_at is not null as completed from "user" where id = ${session.userId}
		`;
		return Boolean(row?.completed);
	}

	test('после входа автостартует, проходит все 48 шагов и навсегда сохраняет завершение', async ({
		page,
		browser
	}) => {
		test.setTimeout(240_000);
		await page.goto('/books', { waitUntil: 'domcontentloaded' });
		await expect(panel(page)).toBeVisible({ timeout: 10_000 });
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'welcome');
		expect(
			await page.evaluate(() => localStorage.getItem('hedgehog:guide-autostart-session'))
		).toBeTruthy();

		// Тот же браузер и та же сессия: после reload автостарт не повторяется.
		await page.reload({ waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(500);
		await expect(panel(page)).toHaveCount(0);

		// А новый браузер до завершения снова получает автозапуск.
		const fresh = await browser.newContext({ viewport: { width: 1280, height: 720 } });
		await fresh.addCookies(await page.context().cookies());
		const freshPage = await fresh.newPage();
		await freshPage.goto('/books', { waitUntil: 'domcontentloaded' });
		await freshPage.waitForTimeout(1500);
		await expect(panel(freshPage)).toBeVisible({ timeout: 10_000 });
		await expect(panel(freshPage)).toHaveAttribute('data-guide-step', 'welcome');
		await fresh.close();

		await openGuide(page);

		for (let index = 0; index < STEP_IDS.length; index += 1) {
			const id = STEP_IDS[index];
			const stepPanel = panel(page);
			await expect(stepPanel).toHaveAttribute('data-guide-step', id);
			await page.waitForTimeout(150);
			await expect(stepPanel).toContainText(`Шаг ${index + 1} из ${STEP_IDS.length}`);
			await expect(page).toHaveURL(PATH_PATTERNS[id]);
			await expect(stepPanel.getByRole('alert')).toHaveCount(0);

			if (id === 'welcome' || id === 'finale') {
				await expect(page.locator('[data-guide-highlight]')).toHaveCount(0);
			} else {
				await expect(page.locator('[data-guide-highlight]')).toHaveCount(1);
				const panelBox = await stepPanel.boundingBox();
				const highlightBox = await page.locator('[data-guide-highlight]').boundingBox();
				expect(
					boxesOverlap(panelBox, highlightBox),
					`${id}: подсказка не должна перекрывать цель`
				).toBe(false);
			}

			if (id.startsWith('menu')) {
				await expect(page.locator('[data-guide-press]')).toHaveCount(1);
			}
			if (id.startsWith('menu')) {
				await page.evaluate(() => {
					const state = window as unknown as {
						__guideMenuClicks?: string[];
						__guideMenuClicksWatched?: boolean;
					};
					state.__guideMenuClicks = [];
					if (!state.__guideMenuClicksWatched) {
						state.__guideMenuClicksWatched = true;
						document.addEventListener(
							'click',
							(event) => {
								if (!(event.target instanceof Element)) return;
								const guide = event.target
									.closest('[data-guide^="nav-"]')
									?.getAttribute('data-guide');
								if (guide) state.__guideMenuClicks?.push(guide);
							},
							true
						);
					}
				});
			}

			// В дефолтном конфиге озвучек нет: кнопка Play должна отсутствовать.
			await expect(stepPanel.getByRole('button', { name: /озвучку/ })).toHaveCount(0);

			if (id === 'searchResults') {
				await expect(page.locator('#global-search-input')).toHaveValue('Паладин');
			}
			if (id === 'catalog') {
				await expect(page.locator('#global-search-input')).toHaveCount(0);
			}
			if (id === 'moments') {
				await expect(page).toHaveURL(/tab=illustrations/);
				await expect(page.locator('[data-guide="moment-submit"]').first()).toBeVisible();
			}
			if (id === 'chapterDownload') {
				await expect(
					page.locator('[data-guide="volume-tabs"] [role="tab"][aria-selected="true"]')
				).toContainText('Главы');
				await expect(page.locator('[data-guide="chapter-download"]').first()).toBeVisible();
			}
			if (id === 'notificationSettings') {
				await expect(page.locator('[data-guide="notification-telegram"]')).toBeVisible();
				await expect(stepPanel).toContainText('Telegram');
			}
			if (id === 'walletLink') {
				await expect(page.locator('[data-guide="ton-wallet-connect"]')).toBeVisible();
			}
			if (id === 'boosty') {
				await expect(page.locator('[data-guide="boosty-modal"]')).toBeVisible();
				await expect(page.locator('[data-guide="boosty-qr"]')).toHaveCount(0);
			}
			if (id === 'telegramQr') {
				await expect(page.locator('[data-guide="support-card-qr"]')).toBeVisible();
			}
			if (id === 'broadcasts') {
				await expect(page.locator('[data-guide="support-card-qr"]')).toHaveCount(0);
				await expect(page.locator('[data-guide="support-sheet-close"]')).toHaveCount(0);
			}

			if (index < STEP_IDS.length - 1) {
				await stepPanel.getByRole('button', { name: 'Далее', exact: true }).click();
				await expect(stepPanel).toHaveAttribute('data-guide-step', STEP_IDS[index + 1], {
					timeout: 20_000
				});

				if (id.startsWith('menu')) {
					const expected = id.replace(/^menu/, 'nav-').toLowerCase();
					const clicks = await page.evaluate(
						() => (window as unknown as { __guideMenuClicks?: string[] }).__guideMenuClicks ?? []
					);
					if (id === 'menuFeedback') {
						expect(clicks).not.toContain('nav-feedback');
					} else {
						expect(clicks, `${id}: пункт должен получить press-клик`).toContain(expected);
					}
				}
			}
		}

		await expect.poll(guideCompletedInDb, { timeout: 10_000 }).toBe(true);
		await panel(page).getByRole('button', { name: 'Завершить', exact: true }).click();
		await expect(panel(page)).toHaveCount(0);
		await expect(page).toHaveURL(PATH_PATTERNS.finale);
		await expect(page.locator('[data-guide-highlight]')).toHaveCount(0);

		// Новое устройство после завершения: серверный флаг запрещает автостарт.
		const after = await browser.newContext({ viewport: { width: 1280, height: 720 } });
		await after.addCookies(await page.context().cookies());
		const afterPage = await after.newPage();
		await afterPage.goto('/books', { waitUntil: 'domcontentloaded' });
		await afterPage.waitForTimeout(800);
		await expect(panel(afterPage)).toHaveCount(0);
		await after.close();
	});

	test('поддерживает точки, стрелки, Escape и focus trap; после завершения снова открывается', async ({
		page
	}) => {
		test.setTimeout(120_000);
		await openGuide(page);

		await page.keyboard.press('ArrowRight');
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'search');
		await page.keyboard.press('ArrowLeft');
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'welcome');

		await panel(page).getByRole('button', { name: 'Перейти к шагу 9', exact: true }).click();
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'volume', { timeout: 20_000 });
		await expect(page).toHaveURL(PATH_PATTERNS.volume);
		await page.keyboard.press('ArrowLeft');
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'book');
		await expect(page).toHaveURL(PATH_PATTERNS.book);

		for (let index = 0; index < 30; index += 1) await page.keyboard.press('Tab');
		expect(
			await page.evaluate(() => Boolean(document.activeElement?.closest('[data-guide-panel]')))
		).toBe(true);

		await page.keyboard.press('Escape');
		await expect(panel(page)).toHaveCount(0);

		await page.getByRole('button', { name: 'Другое', exact: true }).first().click();
		await page.getByRole('button', { name: 'Пройти гайд', exact: true }).click();
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'welcome');
	});
});

test.describe('Гайд по сайту: гость', () => {
	test('пункт «Пройти гайд» скрыт без авторизации', async ({ page }) => {
		await page.goto('/books', { waitUntil: 'domcontentloaded' });
		await page.getByRole('button', { name: 'Другое', exact: true }).first().click();
		await expect(page.getByRole('button', { name: 'Пройти гайд', exact: true })).toHaveCount(0);
		await expect(panel(page)).toHaveCount(0);
	});
});
