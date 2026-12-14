import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
	testDir: 'tests/e2e',
	webServer: process.env.UNSOAPED_BASE_URL
		? undefined
		: [
				{
					command: 'bun tests/unsoaped/review-server.ts',
					url: 'http://127.0.0.1:24174',
					timeout: 30000,
				},
				{
					command: 'bun --bun nuxt dev --host 127.0.0.1 --port 24173',
					url: 'http://127.0.0.1:24173/unsoaped',
					timeout: 240000,
					env: {
						NUXT_PUBLIC_GRAPHQL_HTTP_URL: 'http://127.0.0.1:24174',
						NUXT_ENABLE_DEVTOOLS: 'false',
					},
				},
			],
	testMatch: 'unsoaped.e2e.ts',
	timeout: 120_000,
	expect: { timeout: 30000 },
	use: { baseURL: process.env.UNSOAPED_BASE_URL ?? 'http://127.0.0.1:24173' },
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		{ name: 'mobile', use: { ...devices['Pixel 7'] } },
		{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
	],
})

