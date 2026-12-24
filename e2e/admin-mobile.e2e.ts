import { test, expect } from '@playwright/test';
import {
	addAdminSessionCookie,
	findAdminSession,
	type AdminSession
} from './support/admin-session';

/**
 * Мобильный smoke админки на ширине 390px с реальной серверной admin-сессией.
 * Основной chromium-проект запускает файл на 390px; WebKit — отдельным конфигом
 * (playwright.webkit.config.ts), т.к. CI ставит только Chromium.
 * Только GET-навигация — никаких мутаций.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const MOBILE_PAGES = [
	{ path: '/admin', heading: 'Панель управления контентом', marker: null },
	{ path: '/admin/content', heading: 'Контент', marker: null },
	{ path: '/admin/users', heading: 'Пользователи', marker: null },
	{ path: '/admin/site?tab=support', heading: 'Сайт', marker: 'Boosty' }
] as const;

test.describe('мобильная админка 390px', () => {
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

	for (const item of MOBILE_PAGES) {
		test(`${item.path}: открывается с admin-сессией, без горизонтального скролла`, async ({
			page
		}) => {
			const pageErrors: string[] = [];
			page.on('pageerror', (error) => pageErrors.push(error.message));

			const response = await page.goto(item.path, { waitUntil: 'domcontentloaded' });
			expect(response?.status(), `${item.path} должен отвечать 200`).toBe(200);
			await expect(page.getByRole('heading', { level: 1, name: item.heading })).toBeVisible({
				timeout: 15_000
			});
			expect(new URL(page.url()).pathname, 'admin-сессия должна приниматься сервером').toBe(
				item.path.split('?')[0]
			);
			await expect(page.getByRole('navigation', { name: 'Разделы админки' })).toBeVisible();
			if (item.marker) {
				await expect(page.getByText(item.marker, { exact: true }).first()).toBeVisible();
			}
			await page.waitForTimeout(400);

			const { scrollWidth, innerWidth } = await page.evaluate(() => ({
				scrollWidth: document.documentElement.scrollWidth,
				innerWidth: window.innerWidth
			}));
			expect(
				scrollWidth - innerWidth,
				`горизонтальный скролл на 390px: ${scrollWidth}px`
			).toBeLessThanOrEqual(0);
			expect(pageErrors, pageErrors.join('\n')).toEqual([]);
		});
	}
});
