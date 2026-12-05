import { test, expect } from '@playwright/test';

test('каталог показывает книги без поиска', async ({ page }) => {
	await page.goto('/books');
	await expect(page.getByRole('heading', { name: 'Каталог', exact: true })).toBeVisible();
	await expect(page.getByText('Реинкарнация безработного').first()).toBeVisible();
	await expect(page.getByPlaceholder('Поиск...')).toHaveCount(0);
	await expect(page.getByText('Повелитель').first()).toBeVisible();
});
