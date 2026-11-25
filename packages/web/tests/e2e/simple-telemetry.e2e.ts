import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'
import { getBuildAssetsDir } from '../../config/buildAssets'
import { test } from '../support/browser'

test.setTimeout(120_000)

async function openFixture(page: Page) {
	await page.setViewportSize({ width: 1000, height: 800 })
	const entry = fileURLToPath(
		new URL('../fixtures/simple-telemetry.ts', import.meta.url),
	).replaceAll('\\', '/')
	const script = `${getBuildAssetsDir(process.env.NUXT_BUILD_REVISION)}@fs/${entry.replace(/^\/+/, '')}`
	await page.route('**/@nuxt/ui/**/runtime/components/Alert.vue*', (route) =>
		route.fulfill({
			contentType: 'application/javascript',
			body: 'export default { render() { return this.$slots.description?.() } }',
		}),
	)
	await page.route('**/__simple-telemetry-fixture', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>.flex{display:flex}.flex-row{flex-direction:row}.flex-col{flex-direction:column}.flex-1{flex:1}.w-\\[64px\\]{width:64px}svg[width="300"]{width:300px;height:auto}.demo{width:800px}</style></head><body><main id="fixture" class="demo"></main><script type="module" src="${script}"></script></body></html>`,
		}),
	)
	await page.goto('/__simple-telemetry-fixture')
	await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible()
}

async function value(page: Page, name: string) {
	return page.getByText(name, { exact: true }).locator('..').locator('div').nth(1)
}

async function drag(page: Page, handle: string, origin: string, x: number, y: number) {
	const target = page.getByTestId(handle)
	const box = await target.boundingBox()
	if (!box) throw new Error(`Missing ${handle}`)
	const coordinates = await page.getByTestId(origin).evaluate(
		(element, point) => {
			const svg = element.closest('svg')
			if (!svg) throw new Error('Missing fixture SVG')
			const rect = element.getBoundingClientRect()
			const root = svg.getBoundingClientRect()
			return {
				x: rect.left + point.x * (root.width / Number(svg.getAttribute('width'))),
				y: rect.top + point.y * (root.height / Number(svg.getAttribute('height'))),
			}
		},
		{ x, y },
	)
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(coordinates.x, coordinates.y)
	await page.mouse.up()
}

test('updates all telemetry tabs for horizontal velocity and pitch', async ({ page }) => {
	await openFixture(page)
	await drag(page, 'velocity-handle', 'vehicle-origin', 0, -48)
	await expect(await value(page, 'Velocity magnitude')).toHaveText('10,000')
	await drag(page, 'pitch-handle', 'pitch-origin', 0, 25)
	await expect(await value(page, 'Up Dot Vector')).toHaveText('0')
	await page.getByRole('button', { name: 'Drift / Local' }).click()
	await expect(await value(page, 'Drift angle')).toHaveText('0')
	await expect(await value(page, 'Local X')).toHaveText('0')
	await expect(await value(page, 'Local Y')).toHaveText('-10,000')
	await expect(await value(page, 'Local Z')).toHaveText('0')
	await page.getByRole('button', { name: 'Global / Compass' }).click()
	await expect(await value(page, 'Global X')).toHaveText('0')
	await expect(await value(page, 'Global Y')).toHaveText('0')
	await expect(await value(page, 'Global Z')).toHaveText('10,000')
	await expect(await value(page, 'Global compass')).toHaveText('0')
	await page.getByRole('button', { name: 'Euler / Lookat' }).click()
	await expect(await value(page, 'Angle X')).toHaveText('-9,000')
	await expect(await value(page, 'Angle Y')).toHaveText('0')
	await expect(await value(page, 'Angle Z')).toHaveText('0')
	await expect(await value(page, 'Lookat X')).toHaveText('-0')
	await expect(await value(page, 'Lookat Y')).toHaveText('10,000')
	await expect(await value(page, 'Lookat Z')).toHaveText('-1')
})

test('handles movement, rotation, roll, limits, and reset at CSS scale', async ({ page }) => {
	await openFixture(page)
	const mainSvg = page
		.getByTestId('vehicle-origin')
		.locator('xpath=ancestor::*[local-name()="svg"]')
	await mainSvg.evaluate((svg) => {
		svg.style.width = '150px'
	})
	await drag(page, 'move-handle', 'vehicle-origin', 400, -400)
	await expect(page.getByTestId('vehicle-origin').locator('..')).toHaveAttribute(
		'transform',
		'translate(300 0) rotate(0)',
	)
	await page.getByRole('button', { name: 'Reset' }).click()
	await drag(page, 'rotation-handle', 'vehicle-origin', 15, 15)
	await expect(await value(page, 'Global Y-axis')).toHaveText('9,000')
	await drag(page, 'roll-handle', 'roll-origin', 0, 25)
	await expect(await value(page, 'Up Dot Vector')).toHaveText('0')
	await drag(page, 'velocity-handle', 'vehicle-origin', 100, 0)
	await expect(await value(page, 'Velocity magnitude')).toHaveText('20,000')
	await page.getByRole('button', { name: 'Global / Compass' }).click()
	await expect(await value(page, 'Global X')).toHaveText('20,000')
	await page.getByRole('button', { name: 'Reset' }).click()
	await expect(await value(page, 'Global X')).toHaveText('0')
	await expect(page.getByTestId('vehicle-origin').locator('..')).toHaveAttribute(
		'transform',
		'translate(160 140) rotate(0)',
	)
	await page.getByRole('button', { name: 'Speed / Heading' }).click()
	await expect(await value(page, 'Up Dot Vector')).toHaveText('100')
	await drag(page, 'velocity-handle', 'vehicle-origin', 0, -48)
	await expect(await value(page, 'Velocity magnitude')).toHaveText('10,000')
})
