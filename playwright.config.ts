import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	retries: process.env.CI ? 1 : 0,
	webServer: {
		command: 'pnpm preview -- --host 0.0.0.0 --port 4173',
		url: 'http://localhost:4173',
		reuseExistingServer: !process.env.CI
	},
	use: {
		baseURL: 'http://localhost:4173',
		trace: 'on-first-retry'
	},
	testMatch: '**/*.e2e.{ts,js}',
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] }
		}
	]
});
