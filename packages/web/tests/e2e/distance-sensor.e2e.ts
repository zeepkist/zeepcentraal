import { fileURLToPath } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
import { getBuildAssetsDir } from '../../config/buildAssets'
import { test } from '../support/browser'

async function openFixture(page: Page) {
	const entry = fileURLToPath(
		new URL('../fixtures/distance-sensor.ts', import.meta.url),
	).replaceAll('\\', '/')
	const script = `${getBuildAssetsDir(process.env.NUXT_BUILD_REVISION)}@fs/${entry.replace(/^\/+/, '')}`
	await page.route('**/@nuxt/ui/**/runtime/components/Alert.vue*', (route) =>
		route.fulfill({
			contentType: 'application/javascript',
			body: 'export default { render() { return this.$slots.description?.() } }',
		}),
	)
	await page.route('**/__distance-sensor-fixture', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>svg { width: 300px; height: auto }</style></head><body><main id="fixture"></main><script type="module" src="${script}"></script></body></html>`,
		}),
	)
	await page.goto('/__distance-sensor-fixture')
	await expect(page.getByTestId('dimension-x')).toBeAttached()
}

function value(page: Page, name: string) {
	return page.getByText(name, { exact: true }).locator('..').locator('div').nth(1)
}

async function expectBackdrop(dimension: Locator) {
	const backdrop = dimension.locator('rect')
	const label = dimension.locator('text')
	await expect(backdrop).toHaveAttribute('fill', '#000')
	await expect(backdrop).toHaveAttribute('opacity', '.5')
	await expect
		.poll(async () => {
			const transform = await label.getAttribute('transform')
			const rectTransform = await backdrop.getAttribute('transform')
			const bounds = await dimension.evaluate((element) => {
				const rect = element.querySelector('rect')?.getBBox()
				const text = element.querySelector('text')?.getBBox()
				if (!rect || !text) throw new Error('Missing dimension backdrop or label')
				return (
					rect.width > 0 &&
					text.width > 0 &&
					rect.x <= text.x &&
					rect.x + rect.width >= text.x + text.width &&
					rect.y <= text.y &&
					rect.y + rect.height >= text.y + text.height
				)
			})
			return bounds && transform === rectTransform
		})
		.toBe(true)
}

async function drag(page: Page, handle: string, origin: string, x: number, y: number) {
	const box = await page.getByTestId(handle).boundingBox()
	if (!box) throw new Error(`Missing ${handle}`)
	const target = await page.getByTestId(origin).evaluate(
		(element, point) => {
			const svg = element.closest('svg')
			if (!svg) throw new Error('Missing SVG')
			const originRect = element.getBoundingClientRect()
			const svgRect = svg.getBoundingClientRect()
			return {
				x: originRect.left + (point.x * svgRect.width) / Number(svg.getAttribute('width')),
				y: originRect.top + (point.y * svgRect.height) / Number(svg.getAttribute('height')),
			}
		},
		{ x, y },
	)
	const offset = handle === 'move-handle' ? 5 : 0
	await page.mouse.move(box.x + box.width / 2 + offset, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(target.x + offset, target.y)
	await page.mouse.up()
}

test('switches axes and rotates dimensions with the sensor only', async ({ page }) => {
	await openFixture(page)
	await expect(value(page, 'Axis X distance')).toHaveText('200,000')
	await expect(value(page, 'Axis Z distance')).toHaveText('200,000')
	await drag(page, 'sensor-handle', 'sensor-origin', 15, 15)
	await expect(value(page, 'Axis X distance')).toHaveText('-200,000')
	await expect(value(page, 'Axis Z distance')).toHaveText('200,000')
	await expect(page.getByTestId('dimension-x').locator('text')).toHaveText('200,000')
	await expect(page.getByTestId('dimension-x').locator('text')).toHaveAttribute(
		'transform',
		/rotate\(90 /,
	)
	await expectBackdrop(page.getByTestId('dimension-x'))
	await expectBackdrop(page.getByTestId('dimension-z'))
	await drag(page, 'rotation-handle', 'vehicle-origin', 15, 15)
	await expect(value(page, 'Axis X distance')).toHaveText('-200,000')
	await page.getByLabel('Use global coordinate system').check()
	await expect(value(page, 'Axis X distance')).toHaveText('200,000')
	await expect(page.getByTestId('dimension-x').locator('text')).toHaveAttribute(
		'transform',
		/rotate\(0 /,
	)
})

test('places short labels outside and long labels inside without intercepting handles', async ({
	page,
}) => {
	await openFixture(page)
	const dimension = page.getByTestId('dimension-x')
	await expect(dimension).toHaveAttribute('data-placement', 'outside')
	await expectBackdrop(dimension)
	await expect(dimension.locator('path')).toHaveAttribute(
		'd',
		/^M140 160L140 178M160 160L160 178/,
	)
	await drag(page, 'move-handle', 'vehicle-origin', 100, -10)
	await expect(dimension).toHaveAttribute('data-placement', 'inside')
	await expect(dimension.locator('text')).toHaveText('1,200,000')
	await expectBackdrop(dimension)
	await expect(dimension).toHaveAttribute('pointer-events', 'none')
	const svg = page.getByTestId('vehicle-origin').locator('xpath=ancestor::*[local-name()="svg"]')
	await svg.evaluate((el) => {
		;(el as SVGElement).style.width = '150px'
	})
	await drag(page, 'move-handle', 'vehicle-origin', -400, 400)
	await expect(value(page, 'Axis X distance')).toHaveText('-1,400,000')
	await expect(dimension.locator('text')).toHaveText('1,400,000')
	for (const axis of ['x', 'z']) {
		const label = page.getByTestId(`dimension-${axis}`).locator('text')
		const bounds = await label.evaluate((element) => {
			const rect = element.getBoundingClientRect()
			const svg = element.closest('svg')?.getBoundingClientRect()
			if (!svg) throw new Error('Missing SVG')
			return {
				left: rect.left - svg.left,
				right: svg.right - rect.right,
				top: rect.top - svg.top,
				bottom: svg.bottom - rect.bottom,
			}
		})
		expect(
			Math.min(bounds.left, bounds.right, bounds.top, bounds.bottom),
		).toBeGreaterThanOrEqual(-1)
	}
})

test('shows zero dimensions when sensor and vehicle coincide', async ({ page }) => {
	await openFixture(page)
	await drag(page, 'move-handle', 'vehicle-origin', -20, 20)
	await expect(value(page, 'Direct distance')).toHaveText('0')
	await expect(page.getByTestId('dimension-x')).toHaveAttribute('data-placement', 'outside')
	await expect(page.getByTestId('dimension-x').locator('text')).toHaveText('0')
	await expect(page.getByTestId('dimension-z').locator('text')).toHaveText('0')
})
