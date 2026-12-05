import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'
import { getBuildAssetsDir } from '../../config/buildAssets'
import { test } from '../support/browser'

test.setTimeout(120_000)

async function openFixture(page: Page) {
	const entry = fileURLToPath(new URL('../fixtures/graphic-2d.ts', import.meta.url)).replaceAll(
		'\\',
		'/',
	)
	const script = `${getBuildAssetsDir(process.env.NUXT_BUILD_REVISION)}@fs/${entry.replace(/^\/+/, '')}`
	await page.route('**/__graphic-2d-fixture', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html><body><main id="fixture"></main><script type="module" src="${script}"></script></body></html>`,
		}),
	)
	await page.goto('/__graphic-2d-fixture')
	await expect(page.getByTestId('default')).toBeVisible()
}

test('renders axes, default grid and origin without graduations', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('default')
	await expect(svg).toHaveAttribute('viewBox', '0 0 500 300')
	await expect(svg.locator('path[stroke="#FF0000"]').first()).toHaveAttribute(
		'd',
		'M10 150h480l-5 5m0-10l5 5',
	)
	await expect(svg.locator('path[stroke="#4040FF"]').first()).toHaveAttribute(
		'd',
		'M250 290v-280l-5 5m10 0l-5 -5',
	)
	await expect(svg.locator('path[stroke-dasharray="2 5"]')).toHaveCount(1)
	await expect(svg.locator('path[stroke-dasharray="5 10"]')).toHaveCount(1)
	await expect(svg.locator('circle[fill="green"]')).toHaveAttribute('cx', '250')
	await expect(svg.locator('circle[fill="green"]')).toHaveAttribute('cy', '150')
	await expect(svg.locator('text[fill="white"]')).toHaveText('0')
	await expect(svg.locator('text').filter({ hasText: /^100$/ })).toHaveCount(0)
})

test('renders graduations at the scaled SVG coordinates', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('graduations')
	await expect(svg).toHaveAttribute('viewBox', '0 0 300 300')
	await expect(svg.locator('text').filter({ hasText: /^100$/ })).toHaveCount(2)
	await expect(svg.locator('text').filter({ hasText: /^-100$/ })).toHaveCount(2)
	await expect(svg.locator('g path[stroke="#FF0000"]').nth(1)).toHaveAttribute(
		'd',
		'M50 145v10M250 145v10',
	)
	await expect(svg.locator('g path[stroke="#4040FF"]').nth(1)).toHaveAttribute(
		'd',
		'M145 50h10M145 250h10',
	)
	const xLabel = svg.locator('text[id*="_x_100"]')
	await expect.poll(async () => Number(await xLabel.getAttribute('x'))).toBeLessThan(250)
	await expect.poll(async () => Number(await xLabel.getAttribute('x'))).toBeGreaterThan(200)
})

test('respects optional grid and origin settings', async ({ page }) => {
	await openFixture(page)
	const hidden = page.getByTestId('hidden')
	await expect(hidden.locator('path[stroke-dasharray]')).toHaveCount(0)
	await expect(hidden.locator('text[fill="white"]')).toHaveCount(0)
	const graduations = page.getByTestId('graduations-without-grid')
	await expect(graduations.locator('path[stroke-dasharray]')).toHaveCount(0)
	await expect(graduations.locator('text[fill="white"]')).toHaveText('0')
	await expect(graduations.locator('text').filter({ hasText: /^100$/ })).toHaveCount(2)
})

test('dragging uses SVG coordinates after CSS scaling and releases capture', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('default')
	await svg.evaluate((element) => {
		element.style.width = '250px'
	})
	const handle = page.getByTestId('handle')
	const box = await handle.boundingBox()
	if (!box) throw new Error('Missing drag handle')
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 15)
	await expect(page.getByTestId('position')).toHaveText('90,20')
	await page.mouse.up()
	await page.mouse.move(box.x, box.y)
	await expect(page.getByTestId('position')).toHaveText('90,20')
})
