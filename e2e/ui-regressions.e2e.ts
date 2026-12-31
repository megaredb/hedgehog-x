import { test, expect } from '@playwright/test';

const VOLUME_URL = '/books/overlord/overlord_vol_1';

test.describe('UI regressions из объединённого ревью', () => {
	test('deep-link с version=default не падает и безопасно очищает URL', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(`${VOLUME_URL}?chapter=overlord_v1_c1&version=default`, {
			waitUntil: 'domcontentloaded'
		});
		await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15000 });
		await expect(page).not.toHaveURL(/[?&]version=default(?:&|$)/, { timeout: 10000 });
		await page.waitForTimeout(300);
		expect(errors).toEqual([]);
	});

	test('/books/overlord (десктоп): два вида — одна кнопка, без группы из двух кнопок', async ({
		page
	}) => {
		await page.goto('/books/overlord', { waitUntil: 'domcontentloaded' });
		const switcher = page.getByRole('button', { name: /Вид отображения томов/ });
		await expect(switcher).toBeVisible({ timeout: 15000 });
		await expect(switcher).toHaveAccessibleName(/Переключить на «Список»/);
		await expect(page.locator('[data-view-mode-toggle]')).toHaveCount(1);
		await expect(page.getByRole('group', { name: 'Вид отображения томов' })).toHaveCount(0);

		await switcher.click();
		await expect(switcher).toHaveAccessibleName(/Переключить на «Сетка»/);
		await expect
			.poll(() => page.evaluate(() => localStorage.getItem('hedgehog:volumes-view')))
			.toBe('list');
	});

	test.describe('мобильная ширина 390', () => {
		test.use({ viewport: { width: 390, height: 844 } });

		test('/broadcasts укладывается в экран без горизонтального скролла', async ({ page }) => {
			await page.goto('/broadcasts', { waitUntil: 'domcontentloaded' });
			await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({
				timeout: 15000
			});
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - window.innerWidth
			);
			expect(overflow).toBeLessThanOrEqual(0);
		});

		test('/broadcasts сообщает выбранную область и переключает её', async ({ page }) => {
			await page.goto('/broadcasts', { waitUntil: 'domcontentloaded' });
			const group = page.getByRole('tablist', { name: 'Область трансляций' });
			await expect(group).toBeVisible({ timeout: 15000 });
			const all = group.getByRole('tab', { name: /^Все/ });
			const official = group.getByRole('tab', { name: /^Официальные/ });
			await expect(all).toHaveAttribute('aria-selected', 'true');
			await expect(official).toHaveAttribute('aria-selected', 'false');
			await official.click();
			await expect(official).toHaveAttribute('aria-selected', 'true');
			await expect(all).toHaveAttribute('aria-selected', 'false');
			await expect(page).toHaveURL(/[?&]scope=official(?:&|$)/);
		});

		test('/books/overlord: кнопка вида сразу меняет Сетка ↔ Список без drawer', async ({
			page
		}) => {
			await page.goto('/books/overlord', { waitUntil: 'domcontentloaded' });
			const switcher = page.getByRole('button', { name: /Вид отображения томов/ });
			await expect(switcher).toBeVisible({ timeout: 15000 });
			await expect(switcher).toHaveAccessibleName(/Переключить на «Список»/);
			await expect(page.locator('[data-view-mode-toggle]')).toHaveCount(1);
			await expect(page.getByRole('group', { name: 'Вид отображения томов' })).toHaveCount(0);
			const switchBox = await switcher.boundingBox();
			expect(switchBox?.width).toBeGreaterThanOrEqual(44);
			expect(switchBox?.height).toBeGreaterThanOrEqual(44);

			await switcher.click();
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(switcher).toHaveAccessibleName(/Переключить на «Сетка»/);
			await expect
				.poll(() => page.evaluate(() => localStorage.getItem('hedgehog:volumes-view')))
				.toBe('list');
			await expect(page.locator('#volumes')).toHaveClass(/flex-col/);

			await switcher.click();
			await expect(switcher).toHaveAccessibleName(/Переключить на «Список»/);
			await expect
				.poll(() => page.evaluate(() => localStorage.getItem('hedgehog:volumes-view')))
				.toBe('grid');
		});
	});

	test('прерванная загрузка после reload перестаёт блокировать очередь', async ({ page }) => {
		await page.goto('/downloads', { waitUntil: 'domcontentloaded' });
		await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15000 });
		const key = `interrupted-e2e-${Date.now()}`;
		await page.evaluate(async (chapterId) => {
			const openDb = () =>
				new Promise<IDBDatabase>((resolve, reject) => {
					const request = indexedDB.open('HedgehogDB');
					request.onerror = () => reject(request.error);
					request.onsuccess = () => resolve(request.result);
				});
			const deadline = Date.now() + 15000;
			while (Date.now() < deadline) {
				const db = await openDb();
				if (db.objectStoreNames.contains('downloads')) {
					try {
						await new Promise<void>((resolve, reject) => {
							const tx = db.transaction('downloads', 'readwrite');
							tx.onerror = () => reject(tx.error);
							tx.oncomplete = () => resolve();
							tx.objectStore('downloads').put({
								chapterId,
								status: 'downloading',
								title: 'E2E interrupted download',
								createdAt: Date.now()
							});
						});
						db.close();
						return;
					} catch {
						// The Dexie schema upgrade is still in flight; retry.
					}
				}
				db.close();
				await new Promise((resolve) => setTimeout(resolve, 100));
			}
			throw new Error('downloads store did not become ready');
		}, key);

		await page.reload({ waitUntil: 'domcontentloaded' });
		await expect
			.poll(
				() =>
					page.evaluate(async (chapterId) => {
						const db = await new Promise<IDBDatabase>((resolve, reject) => {
							const request = indexedDB.open('HedgehogDB');
							request.onerror = () => reject(request.error);
							request.onsuccess = () => resolve(request.result);
						});
						if (!db.objectStoreNames.contains('downloads')) {
							db.close();
							return 'not-ready';
						}
						const row = await new Promise<{ status?: string } | undefined>((resolve, reject) => {
							const tx = db.transaction('downloads', 'readonly');
							const request = tx.objectStore('downloads').get(chapterId);
							request.onsuccess = () => resolve(request.result);
							request.onerror = () => reject(request.error);
						});
						db.close();
						return row?.status ?? 'deleted';
					}, key),
				{ timeout: 10000 }
			)
			.not.toBe('downloading');
	});
});
