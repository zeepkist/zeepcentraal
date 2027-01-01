import { fileURLToPath } from 'node:url'

import { expect } from '@playwright/test'

import { getBuildAssetsDir } from '../../config/buildAssets'
import { test } from '../support/browser'

test.setTimeout(60_000)

test.beforeEach(async ({ page }) => {
	await page.setViewportSize({ width: 900, height: 900 })
	const entry = fileURLToPath(new URL('../fixtures/content-info.ts', import.meta.url)).replaceAll(
		'\\',
		'/',
	)
	const script = `${getBuildAssetsDir(process.env.NUXT_BUILD_REVISION)}@fs/${entry.replace(/^\/+/, '')}`
	await page.route('**/__content-info-fixture', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="fixture"></div><script>window.__NUXT__ = { config: { public: {}, app: {} } }</script><script type="module" src="${script}"></script></body></html>`,
		}),
	)
	await page.goto('/__content-info-fixture')
	await expect(page.locator('#fixture')).toHaveAttribute('data-v-app', '')
})

test('renders cards together with their content and variants', async ({ page }) => {
	const grid = page.getByTestId('normal-grid')
	const first = grid.locator('.grid > div').nth(0)
	const second = grid.locator('.grid > div').nth(1)

	await expect(grid.getByRole('heading', { name: 'First card' })).toBeVisible()
	await expect(grid.getByText('First description')).toBeVisible()
	await expect(first.locator('svg')).toHaveCount(1)
	await expect(second.getByRole('heading', { name: 'Second card' })).toBeVisible()
	await expect(second.getByText('Second description')).toBeVisible()
	await expect(second.locator('svg')).toHaveCount(0)
	await expect(first.locator('.flex.h-full')).toHaveCSS('flex-direction', 'row')
	await expect(second.locator('.flex.h-full')).toHaveCSS('flex-direction', 'column')
	await expect(page.getByTestId('small-grid').getByRole('heading')).toHaveCount(3)
})

for (const { width, normal, small } of [
	{ width: 240, normal: 1, small: 1 },
	{ width: 447, normal: 1, small: 1 },
	{ width: 448, normal: 1, small: 2 },
	{ width: 575, normal: 1, small: 2 },
	{ width: 576, normal: 2, small: 2 },
	{ width: 671, normal: 2, small: 2 },
	{ width: 672, normal: 2, small: 3 },
	{ width: 720, normal: 2, small: 3 },
]) {
	test(`grids adapt to a ${width}px container`, async ({ page }) => {
		await page.getByTestId('fixture').evaluate((element, width) => {
			element.style.width = `${width}px`
		}, width)

		for (const [variant, columns] of [
			['normal', normal],
			['small', small],
		] as const) {
			const sizes = await page
				.getByTestId(`${variant}-grid`)
				.locator(':scope > .grid')
				.evaluate((grid) => {
					const children = Array.from(grid.children)
					return {
						columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
						gridWidth: grid.getBoundingClientRect().width,
						cardWidths: children.map((card) => card.getBoundingClientRect().width),
						scrollWidth: grid.scrollWidth,
					}
				})
			expect(sizes.columns).toBe(columns)
			expect(sizes.cardWidths).toHaveLength(3)
			for (const cardWidth of sizes.cardWidths)
				expect(cardWidth).toBeCloseTo((sizes.gridWidth - 16 * (columns - 1)) / columns, 0)
			expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.gridWidth + 1)
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
			await page.evaluate(() => document.documentElement.clientWidth),
		)
	})
}
