import { test, expect } from '@playwright/test';

test.describe('модальные окна в мобильном альбомном режиме', () => {
	test.use({ viewport: { width: 667, height: 375 } });

	test('окно «Поделиться» помещается и прокручивается без горизонтального скролла', async ({
		page
	}) => {
		await page.goto('/books/overlord/overlord_vol_1');
		await page.getByLabel('Поделиться томом или таймкодом').click();

		const modal = page.locator('[data-slot="modal"]');
		await expect(modal).toBeVisible();

		const box = await modal.boundingBox();
		expect(box).not.toBeNull();
		expect((box?.x ?? 0) >= 8).toBeTruthy();
		expect((box?.y ?? 0) >= 8).toBeTruthy();
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(659);
		expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(375);

		const horizontalOverflow = await modal.evaluate((el) => el.scrollWidth > el.clientWidth);
		expect(horizontalOverflow).toBe(false);

		await expect(page.getByRole('button', { name: 'Скопировать ссылку' })).toBeVisible();
	});
});
