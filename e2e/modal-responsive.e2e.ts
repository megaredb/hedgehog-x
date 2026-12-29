import { test, expect } from '@playwright/test';

test.describe('модальные окна в мобильном альбомном режиме', () => {
	test.use({ viewport: { width: 667, height: 375 } });

	test('окно «Поделиться» помещается и прокручивается без горизонтального скролла', async ({
		page
	}) => {
		await page.goto('/books/overlord/overlord_vol_1');
		await page.getByLabel('Поделиться томом или таймкодом').click();

		const dialog = page.getByRole('dialog', { name: 'Поделиться' }).first();
		await expect(dialog).toBeVisible();
		// BottomDrawer выезжает снизу; геометрию проверяем после анимации.
		await page.waitForTimeout(600);

		const box = await dialog.boundingBox();
		expect(box).not.toBeNull();
		expect((box?.x ?? -1) >= 0).toBeTruthy();
		expect((box?.y ?? -1) >= 0).toBeTruthy();
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(667);
		expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(375);

		const horizontalOverflow = await dialog.evaluate((el) => el.scrollWidth > el.clientWidth);
		expect(horizontalOverflow).toBe(false);

		await expect(page.getByRole('textbox', { name: 'Прямая ссылка' })).toBeVisible();
		expect(
			await page
				.getByRole('dialog', { name: 'Поделиться' })
				.getByRole('button', { name: /Скопировать ссылку|Поделиться…/ })
				.count()
		).toBeGreaterThan(0);
	});
});
