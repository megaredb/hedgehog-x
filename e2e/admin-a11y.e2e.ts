import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
	addAdminSessionCookie,
	findAdminSession,
	type AdminSession
} from './support/admin-session';

/**
 * Admin a11y smoke с реальной серверной admin-сессией (без моков).
 * Без DATABASE_URL / BETTER_AUTH_SECRET / активной admin-сессии тесты пропускаются.
 * Только GET-навигация — никаких мутаций.
 */
const ADMIN_PAGES = [
	{ path: '/admin', heading: 'Панель управления контентом' },
	{ path: '/admin/content', heading: 'Контент' },
	{ path: '/admin/users', heading: 'Пользователи' },
	{ path: '/admin/site?tab=support', heading: 'Сайт' }
] as const;

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

test.describe('a11y админки: без serious/critical', () => {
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

	for (const item of ADMIN_PAGES) {
		test(`${item.path} — axe serious/critical = 0`, async ({ page }) => {
			const response = await page.goto(item.path, { waitUntil: 'domcontentloaded' });
			expect(response?.status(), `${item.path} должен отвечать 200 с admin-сессией`).toBe(200);
			expect(new URL(page.url()).pathname, 'admin-сессия должна приниматься сервером').toBe(
				item.path.split('?')[0]
			);
			await expect(page.getByRole('heading', { level: 1, name: item.heading })).toBeVisible({
				timeout: 15_000
			});
			await page.waitForTimeout(500);

			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			const blocking = results.violations.filter(
				(violation) => violation.impact && BLOCKING_IMPACTS.has(violation.impact)
			);
			expect(
				blocking,
				blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`).join('\n')
			).toEqual([]);
		});
	}
});
