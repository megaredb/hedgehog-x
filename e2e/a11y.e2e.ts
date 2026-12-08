import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const pages = [
	{ path: '/', name: 'главная' },
	{ path: '/books', name: 'каталог' },
	{ path: '/books/overlord', name: 'книга' },
	{ path: '/books/overlord/overlord_vol_1', name: 'том с плеером' },
	{ path: '/broadcasts', name: 'трансляции' },
	{ path: '/community', name: 'сообщество' },
	{ path: '/about', name: 'о сайте' },
	{ path: '/privacy', name: 'политика конфиденциальности' },
	{ path: '/terms', name: 'условия использования' },
	{ path: '/donors', name: 'топ донатеров' },
	{ path: '/subscription', name: 'подписка (гость)' },
	{ path: '/settings', name: 'настройки' },
	{ path: '/support', name: 'поддержка' },
	{ path: '/auth', name: 'авторизация' }
];

const BLOCKING_IMPACTS = new Set(['serious', 'critical']);

for (const item of pages) {
	test(`a11y: ${item.name} без serious/critical нарушений`, async ({ page }) => {
		const response = await page.goto(item.path, { waitUntil: 'domcontentloaded' });
		expect(response?.status(), `${item.path} должен отвечать 200`).toBe(200);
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
