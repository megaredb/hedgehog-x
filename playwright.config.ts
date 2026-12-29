import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	// Per-test budget: explicit so local runs and CI share the same timeout.
	timeout: 60_000,
	expect: { timeout: 10_000 },
	// Traces/screenshots/videos land here (git-ignored); explicit for clarity.
	outputDir: 'test-results',
	retries: process.env.CI ? 1 : 0,
	webServer: {
		// `pnpm exec` avoids pnpm forwarding a literal `--` to vite, so host/port apply.
		command: 'pnpm exec vite preview --host 0.0.0.0 --port 4173',
		url: 'http://localhost:4173',
		// Always serve the build produced by `pretest:e2e`; never reuse a stale server.
		reuseExistingServer: false,
		timeout: 120_000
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
