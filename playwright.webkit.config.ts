import { defineConfig, devices } from '@playwright/test';

/**
 * Отдельный WebKit-прогон мобильного smoke админки (390px).
 * Основной playwright.config.ts не меняем: CI ставит только Chromium.
 * Запуск:
 *   pnpm exec playwright install webkit
 *   pnpm exec playwright test --config playwright.webkit.config.ts
 * Требует тот же DATABASE_URL/BETTER_AUTH_SECRET и активную admin-сессию,
 * иначе тесты корректно пропускаются.
 */
export default defineConfig({
	timeout: 60_000,
	expect: { timeout: 10_000 },
	outputDir: 'test-results/webkit',
	retries: process.env.CI ? 1 : 0,
	workers: 1,
	webServer: {
		command: 'pnpm exec vite preview --host 0.0.0.0 --port 4173',
		url: 'http://localhost:4173',
		reuseExistingServer: false,
		timeout: 120_000
	},
	use: {
		baseURL: 'http://localhost:4173',
		trace: 'on-first-retry'
	},
	testMatch: '**/admin-mobile.e2e.ts',
	projects: [
		{
			name: 'webkit-mobile',
			use: { ...devices['iPhone 13'] }
		}
	]
});
