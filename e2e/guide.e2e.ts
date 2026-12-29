import { test, expect, type Page } from '@playwright/test';
import {
	addAdminSessionCookie,
	findAdminSession,
	type AdminSession
} from './support/admin-session';

/**
 * Гайд по сайту: меню «Другое → Пройти гайд», 20 шагов, подсветка реальных
 * элементов, переходы, поиск с введённым запросом, плеер, моменты, PWA.
 */
const STEP_IDS = [
	'welcome',
	'search',
	'searchResults',
	'catalog',
	'book',
	'volume',
	'chapters',
	'player',
	'preciseSeek',
	'moments',
	'chapterDownload',
	'bookmarks',
	'history',
	'downloads',
	'pwa',
	'profile',
	'notifications',
	'subscription',
	'broadcasts',
	'finale'
] as const;

const PATH_PATTERNS: Record<(typeof STEP_IDS)[number], RegExp> = {
	welcome: /\/books$/,
	search: /\/books$/,
	searchResults: /\/books$/,
	catalog: /\/books$/,
	book: /\/books\/[^/]+$/,
	volume: /\/books\/[^/]+\/[^/]+$/,
	chapters: /\/books\/[^/]+\/[^/]+$/,
	player: /\/books\/[^/]+\/[^/]+$/,
	preciseSeek: /\/books\/[^/]+\/[^/]+$/,
	moments: /\/books\/[^/]+\/[^/]+$/,
	chapterDownload: /\/books\/[^/]+\/[^/]+$/,
	bookmarks: /\/bookmarks$/,
	history: /\/history$/,
	downloads: /\/downloads$/,
	pwa: /\/settings\?section=storage$/,
	profile: /\/profile$/,
	notifications: /\/notifications$/,
	subscription: /\/subscription$/,
	broadcasts: /\/broadcasts$/,
	finale: /\/broadcasts$/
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
	await page.getByRole('button', { name: 'Другое', exact: true }).first().click();
	await page.getByRole('button', { name: 'Пройти гайд', exact: true }).click();
	await expect(panel(page)).toBeVisible();
	await expect(panel(page)).toHaveAttribute('data-guide-step', 'welcome');
}

test.describe('Гайд по сайту', () => {
	let session: AdminSession | null = null;
	let skipReason = 'admin-сессия ещё не проверена';

	test.beforeAll(async () => {
		const lookup = await findAdminSession();
		session = lookup.session;
		skipReason = lookup.reason;
	});

	test.beforeEach(async ({ context }) => {
		test.skip(!session, skipReason);
		if (session) await addAdminSessionCookie(context, session);
	});

	test('проходит все 20 шагов по маршрутам, подсвечивает реальные элементы и не перекрывает их', async ({
		page
	}) => {
		test.setTimeout(180_000);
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

			if (index < STEP_IDS.length - 1) {
				await stepPanel.getByRole('button', { name: 'Далее', exact: true }).click();
				await expect(stepPanel).toHaveAttribute('data-guide-step', STEP_IDS[index + 1], {
					timeout: 20_000
				});
			}
		}

		await panel(page).getByRole('button', { name: 'Завершить', exact: true }).click();
		await expect(panel(page)).toHaveCount(0);
		await expect(page).toHaveURL(PATH_PATTERNS.finale);
		await expect(page.locator('[data-guide-highlight]')).toHaveCount(0);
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

		await panel(page).getByRole('button', { name: 'Перейти к шагу 6', exact: true }).click();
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
