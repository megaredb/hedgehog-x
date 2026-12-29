import { test, expect, type Page } from '@playwright/test';
import {
	addAdminSessionCookie,
	findAdminSession,
	type AdminSession
} from './support/admin-session';

/**
 * Гайд по сайту: меню «Другое → Пройти гайд», 14 шагов, подсветка целей,
 * переходы между страницами, точки прогресса, клавиатура и завершение.
 * Для защищённых шагов нужна реальная admin-сессия — без неё тесты пропускаются.
 */
const STEP_IDS = [
	'welcome',
	'search',
	'catalog',
	'book',
	'volume',
	'chapters',
	'bookmarks',
	'history',
	'downloads',
	'profile',
	'notifications',
	'subscription',
	'broadcasts',
	'finale'
] as const;

const PATH_PATTERNS: Record<(typeof STEP_IDS)[number], RegExp> = {
	welcome: /\/books$/,
	search: /\/books$/,
	catalog: /\/books$/,
	book: /\/books\/[^/]+$/,
	volume: /\/books\/[^/]+\/[^/]+$/,
	chapters: /\/books\/[^/]+\/[^/]+$/,
	bookmarks: /\/bookmarks$/,
	history: /\/history$/,
	downloads: /\/downloads$/,
	profile: /\/profile$/,
	notifications: /\/notifications$/,
	subscription: /\/subscription$/,
	broadcasts: /\/broadcasts$/,
	finale: /\/broadcasts$/
};

function panel(page: Page) {
	return page.locator('[data-guide-panel]');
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

	test('проходит все 14 шагов по маршрутам, подсвечивает цели и завершается', async ({ page }) => {
		test.setTimeout(120_000);
		await openGuide(page);

		for (let index = 0; index < STEP_IDS.length; index += 1) {
			const id = STEP_IDS[index];
			const stepPanel = panel(page);
			await expect(stepPanel).toHaveAttribute('data-guide-step', id);
			await expect(stepPanel).toContainText(`Шаг ${index + 1} из ${STEP_IDS.length}`);
			await expect(page).toHaveURL(PATH_PATTERNS[id]);
			await expect(page.locator('[data-guide-highlight]')).toHaveCount(
				id === 'welcome' || id === 'finale' ? 0 : 1
			);
			await expect(stepPanel.getByRole('alert')).toHaveCount(0);

			if (index < STEP_IDS.length - 1) {
				await stepPanel.getByRole('button', { name: 'Далее', exact: true }).click();
				await expect(stepPanel).toHaveAttribute('data-guide-step', STEP_IDS[index + 1]);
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

		await panel(page).getByRole('button', { name: 'Перейти к шагу 5', exact: true }).click();
		await expect(panel(page)).toHaveAttribute('data-guide-step', 'volume');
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
