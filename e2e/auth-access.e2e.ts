import { test, expect } from '@playwright/test';

test.describe('Доступ к защищённым маршрутам', () => {
	test('direct-заход ведёт на /auth с from, а /history открыта гостю', async ({ page }) => {
		await page.goto('/profile');
		await expect(page).toHaveURL(/\/auth\?from=%2Fprofile/);
		await expect(page.getByRole('heading', { name: 'Вход в аккаунт' })).toBeVisible();

		await page.goto('/notifications');
		await expect(page).toHaveURL(/\/auth\?from=%2Fnotifications/);

		await page.goto('/history');
		await expect(page).toHaveURL(/\/history$/);
		await expect(
			page.getByRole('heading', { name: 'История прослушиваний' }).first()
		).toBeVisible();
	});

	test('гостю не показывается пункт «Уведомления» в навигации', async ({ page }) => {
		await page.goto('/about');
		await expect(page.locator('[data-slot="notification-nav-link"]')).toHaveCount(0);
		await expect(page.locator('[data-slot="notification-bell"]')).toHaveCount(0);
	});

	test('SPA-переход открывает модалку без смены URL и передаёт redirectTo в OAuth', async ({
		page
	}) => {
		await page.goto('/about');
		await expect(page.getByRole('heading', { name: 'О сайте' })).toBeVisible();
		await page.evaluate(() => {
			const link = document.createElement('a');
			link.id = 'protected-route-test-link';
			link.href = '/notifications?filter=read&x=1#top';
			link.textContent = 'protected link';
			document.body.appendChild(link);
		});
		await page.locator('#protected-route-test-link').click();

		const dialog = page.getByRole('dialog');
		await expect(dialog).toBeVisible();
		await expect(page).toHaveURL(/\/about$/);
		await expect(dialog.getByRole('button', { name: 'Войти через Telegram' })).toBeVisible();

		let callbackURL: string | null = null;
		await page.route('**/api/auth/sign-in/social', async (route) => {
			const body = (route.request().postDataJSON() ?? {}) as { callbackURL?: string };
			callbackURL = body.callbackURL ?? null;
			await route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({ url: 'https://oauth.telegram.org/auth?test=1', redirect: true })
			});
		});
		await page.route('https://oauth.telegram.org/**', (route) =>
			route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' })
		);
		await dialog.getByRole('button', { name: 'Войти через Telegram' }).click();
		await expect(page).toHaveURL(/oauth\.telegram\.org/);
		expect(callbackURL).toBe('http://localhost:4173/notifications?filter=read&x=1#top');
	});
});
