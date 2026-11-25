import { fileURLToPath } from 'node:url'
import { expect, type Locator, type Page } from '@playwright/test'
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

async function expectLabelInside(svg: Locator, text: Locator, hasBackdrop = false) {
	await expect(text).toHaveAttribute('visibility', 'visible')
	await expect
		.poll(() =>
			text.evaluate((element, checkBackdrop) => {
				const label = element as SVGTextElement
				const box = label.getBBox()
				const viewport = label.ownerSVGElement?.viewBox.baseVal
				if (!viewport || box.width <= 0 || box.height <= 0) return false
				const inside =
					box.x >= -0.5 &&
					box.y >= -0.5 &&
					box.x + box.width <= viewport.width + 0.5 &&
					box.y + box.height <= viewport.height + 0.5
				if (!checkBackdrop) return inside
				const rect = label.previousElementSibling
				if (!(rect instanceof SVGRectElement)) return false
				const background = rect.getBBox()
				return (
					inside &&
					background.x <= box.x &&
					background.y <= box.y + 0.5 &&
					background.x + background.width >= box.x + box.width &&
					background.y + background.height >= box.y + box.height - 0.5
				)
			}, hasBackdrop),
		)
		.toBe(true)
	await expect(svg).toBeVisible()
}

async function expectAxisLabelsInMargins(svg: Locator, rightMargin: number, topMargin: number) {
	const horizontal = svg.locator('text').first()
	const vertical = svg.locator('text').nth(1)
	await expect(horizontal).toHaveAttribute('visibility', 'visible')
	await expect(vertical).toHaveAttribute('visibility', 'visible')
	await expect
		.poll(() =>
			horizontal.evaluate((element, margin) => {
				const text = element as SVGTextElement
				const width = text.ownerSVGElement?.viewBox.baseVal.width ?? 0
				const count = text.getNumberOfChars()
				if (!count) return false
				const last = text.getExtentOfChar(count - 1)
				return (
					last.x >= width - margin - 0.1 &&
					last.x <= width + 0.1 &&
					last.x + last.width <= width + 0.1
				)
			}, rightMargin),
		)
		.toBe(true)
	await expect
		.poll(() =>
			vertical.evaluate((element, margin) => {
				const box = (element as SVGTextElement).getBBox()
				return Math.abs(box.y + box.height * 0.75 - (margin - 1)) < 0.1
			}, topMargin),
		)
		.toBe(true)
}

test('reuses integer input with bounds, fast steps and external updates', async ({ page }) => {
	await openFixture(page)
	const input = page.getByLabel('Integer')
	const value = page.getByTestId('integer-value')
	await expect(input).toHaveAttribute('type', 'number')
	await expect(input).toHaveAttribute('step', '1')
	await expect(input).toHaveAttribute('min', '-10')
	await expect(input).toHaveAttribute('max', '20')
	await expect(input).toHaveAttribute('title', 'Page Up or Page Down changes the value by 5.')
	await input.fill('-1.6')
	await expect(input).toHaveValue('-2')
	await expect(value).toHaveText('-2')
	await input.press('PageUp')
	await expect(value).toHaveText('3')
	await input.fill('19')
	await input.press('PageUp')
	await expect(input).toHaveValue('20')
	await expect(value).toHaveText('20')
	await input.fill('-50')
	await expect(input).toHaveValue('-10')
	await expect(value).toHaveText('-10')
	await input.fill('')
	await input.blur()
	await expect(input).toHaveValue('-10')
	await page.getByTestId('set-integer').click()
	await expect(input).toHaveValue('-7')
	await input.press('ArrowUp')
	await expect(value).toHaveText('-6')
	await input.evaluate((element: HTMLInputElement) => {
		element.readOnly = true
	})
	await input.press('PageUp')
	await expect(value).toHaveText('-6')
})

test('digitizer uses integer input and updates its output', async ({ page }) => {
	await page.goto('/wiki/level-editor/v18-logic/logic-operators')
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
	const input = page.getByLabel('Input', { exact: true })
	const output = input.locator('..').locator('span').last()
	await expect(input).toHaveAttribute('step', '1')
	await input.fill('1.6')
	await expect(input).toHaveValue('2')
	await expect(output).toHaveText('1')
	await input.press('PageDown')
	await expect(input).toHaveValue('-8')
	await expect(output).toHaveText('0')
	await page.getByLabel('Invert').check()
	await expect(output).toHaveText('1')
})

test('renders axes, default grid and origin without graduations', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('default')
	await expect(svg).toHaveAttribute('viewBox', '0 0 500 300')
	await expect(svg.locator('path[stroke="#FF0000"]').first()).toHaveAttribute(
		'd',
		'M10 150H490l-5 5m0-10l5 5',
	)
	await expect(svg.locator('path[stroke="#4040FF"]').first()).toHaveAttribute(
		'd',
		'M250 290V10l-5 5m10 0l-5 -5',
	)
	await expect(svg.locator('path.text-gray-700')).toHaveCount(1)
	await expect(svg.locator('path.text-gray-500')).toHaveCount(1)
	await expect(svg.locator('circle[fill="#00FF00"]')).toHaveAttribute('cx', '250')
	await expect(svg.locator('circle[fill="#00FF00"]')).toHaveAttribute('cy', '150')
	await expect(svg.locator('text[fill="#FF0000"]')).toHaveText('x')
	await expect(svg.locator('text[fill="#4040FF"]')).toHaveText('z')
	await expect(svg.locator('text[fill="white"]')).toHaveText('0')
	await expect(svg.locator('text').filter({ hasText: /^100$/ })).toHaveCount(0)
	await expectAxisLabelsInMargins(svg, 10, 10)
})

test('places graduation labels after measuring rendered text', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('graduations')
	await expect(svg).toHaveAttribute('viewBox', '0 0 300 300')
	await expect(svg.locator('text').filter({ hasText: /^100$/ })).toHaveCount(2)
	await expect(svg.locator('text').filter({ hasText: /^-100$/ })).toHaveCount(2)
	const xLabel = svg.locator('text[id$="_v_100"]')
	await expect.poll(async () => Number(await xLabel.getAttribute('x'))).toBeLessThan(250)
	await expect.poll(async () => Number(await xLabel.getAttribute('x'))).toBeGreaterThan(200)
})

test('caps the grid and graduations without changing their spacing', async ({ page }) => {
	await openFixture(page)
	const values = page.getByTestId('large-values')
	await expect(values.locator('text[id$="_v_150000000"]')).toHaveText('150,000,000')
	const large = page.getByTestId('large-graphic')
	await expect(large.locator('text[id$="_v_100"]')).toHaveCount(1)
	await expect(large.locator('text[id$="_v_9900"]')).toHaveCount(1)
	await expect(large.locator('text[id$="_v_-9900"]')).toHaveCount(1)
	await expect(large.locator('text[id$="_v_10000"]')).toHaveCount(0)
	await expect(large.locator('text[id$="_v_-10000"]')).toHaveCount(0)
	await expect(large.locator('path.text-gray-500')).toHaveAttribute('d', /M21900 10V190/)
	await expect(large.locator('path.text-gray-500')).not.toHaveAttribute('d', /M22000 10V190/)
	await expect(large.locator('path.text-gray-700')).toHaveAttribute('d', /M12020 10V190/)
	await page.getByTestId('resize-large-graphic').click()
	await expect(large.locator('text[id$="_v_100"]')).toHaveCount(1)
	await expect(large.locator('text[id$="_v_4400"]')).toHaveCount(1)
	await expect(large.locator('text[id$="_v_9900"]')).toHaveCount(0)
})

test('places the vertical label a quarter height below the upper margin', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('vertical-descender')
	const label = svg.locator('text').nth(1)
	await expect(label).toHaveText('y')
	await expect(label).toHaveAttribute('visibility', 'visible')
	await expect
		.poll(() =>
			label.evaluate((element) => {
				const text = element as SVGTextElement
				const box = text.getBBox()
				return box.y + box.height - box.height / 4
			}),
		)
		.toBeCloseTo(29, 1)
	await expect
		.poll(() =>
			label.evaluate((element) => {
				const text = element as SVGTextElement
				const box = text.getBBox()
				return box.y + box.height
			}),
		)
		.toBeGreaterThan(30)
})

test('respects optional grid and origin settings', async ({ page }) => {
	await openFixture(page)
	const hidden = page.getByTestId('hidden')
	await expect(hidden.locator('path.text-gray-700, path.text-gray-500')).toHaveCount(0)
	await expect(hidden.locator('text[fill="white"]')).toHaveCount(0)
	const graduations = page.getByTestId('graduations-without-grid')
	await expect(graduations.locator('path.text-gray-700, path.text-gray-500')).toHaveCount(0)
	await expect(graduations.locator('text[fill="white"]')).toHaveText('0')
	await expect(graduations.locator('text').filter({ hasText: /^100$/ })).toHaveCount(2)
})

test('applies custom geometry, colors, labels and scales and reacts to changes', async ({
	page,
}) => {
	await openFixture(page)
	const svg = page.getByTestId('custom')
	const hAxis = svg.locator('path[stroke="#123456"]').last()
	const vAxis = svg.locator('path[stroke="#abcdef"]').last()
	const center = svg.locator('circle[fill="#fedcba"]')
	await expect(hAxis).toHaveAttribute('d', 'M30 170H470l-5 5m0-10l5 5')
	await expect(vAxis).toHaveAttribute('d', 'M290 280V20l-5 5m10 0l-5 -5')
	await expect(center).toHaveAttribute('cx', '290')
	await expect(center).toHaveAttribute('cy', '170')
	await expect(svg.getByText('Distance', { exact: true })).toHaveAttribute('fill', '#123456')
	await expect(svg.getByText('Altitude', { exact: true })).toHaveAttribute('fill', '#abcdef')
	await expect(svg.locator('text[id$="_v_-400"]')).toHaveText('-400')
	await expect(svg.locator('text[id$="_v_200"]')).toHaveText('200')
	await expect(svg.locator('text[id$="_h_50"]')).toHaveText('50')
	await expect(svg.locator('text[id$="_h_-50"]')).toHaveText('-50')
	await expectAxisLabelsInMargins(svg, 30, 20)

	await page.getByTestId('update').click()
	await expect(hAxis).toHaveAttribute('d', 'M120 120H380l-5 5m0-10l5 5')
	await expect(vAxis).toHaveAttribute('d', 'M240 240V60l-5 5m10 0l-5 -5')
	await expect(center).toHaveAttribute('cx', '240')
	await expect(center).toHaveAttribute('cy', '120')
	await expect(svg.locator('text[id$="_v_-300"]')).toHaveText('-300')
	await expect(svg.locator('text[id$="_v_300"]')).toHaveText('300')
	await expect(svg.locator('text[id$="_h_-200"]')).toHaveText('-200')
	await expect(svg.locator('text[id$="_h_200"]')).toHaveCount(0)
	await expectAxisLabelsInMargins(svg, 120, 60)
})

test('preserves the vertical axis font size without graduations', async ({ page }) => {
	await openFixture(page)
	const svg = page.getByTestId('long-labels')
	const labels = svg.locator('text')
	await expect(labels).toHaveCount(3)
	await expectLabelInside(svg, labels.last())
	await expect
		.poll(() =>
			labels.nth(1).evaluate((element) => {
				const text = element as SVGTextElement
				const svgElement = text.ownerSVGElement
				if (!svgElement) return false
				const box = text.getBBox()
				return (
					box.y < 0 &&
					getComputedStyle(text).fontSize === getComputedStyle(svgElement).fontSize &&
					!text.style.fontSize
				)
			}),
		)
		.toBe(true)
	await svg.evaluate((element) => {
		element.style.width = '150px'
	})
	await expectLabelInside(svg, labels.last())
	await page.getByTestId('shorten-label').click()
	await expect(labels.first()).toHaveText('Short')
	await expectLabelInside(svg, labels.first())
	await expectLabelInside(svg, labels.last())
	await expectAxisLabelsInMargins(svg, 10, 10)
})

test('places current and hover labels with measured backdrops as values change', async ({
	page,
}) => {
	await page.goto('/wiki/level-editor/v18-logic/math-operators')
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
	const demo = page.locator('p').filter({ hasText: 'Operations with a' }).locator('..')
	const inputA = demo.locator('input').first()
	const inputB = demo.locator('input').nth(1)
	for (const input of [inputA, inputB]) {
		await expect(input).toHaveAttribute('step', '1')
		await expect(input).toHaveAttribute('inputmode', 'numeric')
		await input.fill('1.6')
		await expect(input).toHaveValue('2')
		await input.press('PageUp')
		await expect(input).toHaveValue('12')
		await input.press('PageDown')
		await expect(input).toHaveValue('2')
		await input.fill('')
		await input.blur()
		await expect(input).toHaveValue('2')
	}
	await demo.locator('select').selectOption('20')
	const svg = demo.locator('svg')
	const current = svg.locator('g.text-primary')
	const hover = svg.locator('g.text-white')
	await expect(current.locator('text')).toHaveCount(2)
	for (const text of await current.locator('text').all()) await expectLabelInside(svg, text, true)
	await expect
		.poll(() =>
			current.evaluate((group) => {
				const texts = group.querySelectorAll('text')
				const lines = group.querySelectorAll('line')
				const horizontal = texts[0]?.getBBox()
				const vertical = texts[1]?.getBBox()
				if (!horizontal || !vertical || !lines[0] || !lines[1]) return false
				const x = Number(lines[0].getAttribute('x1'))
				const centerX = Number(lines[1].getAttribute('x1')) + 5
				const y = Number(lines[1].getAttribute('y1'))
				return (
					Math.abs(horizontal.x + horizontal.width / 2 - x) < 0.5 &&
					Math.abs(vertical.x + vertical.width - (centerX - 10)) < 0.5 &&
					Math.abs(vertical.y + vertical.height / 2 - y) < 0.5
				)
			}),
		)
		.toBe(true)
	await demo.locator('input').first().fill('12345')
	await expect(current.locator('text').first()).not.toHaveText('0')
	for (const text of await current.locator('text').all()) await expectLabelInside(svg, text, true)
	await svg.scrollIntoViewIfNeeded()
	const box = await svg.boundingBox()
	if (!box) throw new Error('Missing math graphic')
	await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5)
	await expect(hover.locator('text')).toHaveCount(2)
	for (const text of await hover.locator('text').all()) await expectLabelInside(svg, text, true)
	await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5)
	for (const text of await hover.locator('text').all()) await expectLabelInside(svg, text, true)
	await page.mouse.move(0, 0)
	await expect(hover).toHaveCount(0)
	await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5)
	await expect(hover.locator('text')).toHaveCount(2)
	for (const text of await hover.locator('text').all()) await expectLabelInside(svg, text, true)
	const hoveredX = await hover.locator('text').first().textContent()
	if (!hoveredX) throw new Error('Missing hovered x value')
	await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5)
	await expect
		.poll(async () => Number(await demo.locator('input').first().inputValue()))
		.toBe(Number(hoveredX.replaceAll(',', '').trim()))
})

test('reuses interactive points and selects SVG coordinates after CSS scaling', async ({
	page,
}) => {
	await openFixture(page)
	const svg = page.getByTestId('interactive-one')
	const second = page.getByTestId('interactive-two')
	const current = svg.locator('g.text-primary')
	const hover = svg.locator('g.text-white')
	await expect(page.getByTestId('interactive-slot')).toHaveCount(1)
	await expect(current.locator('text').first()).toHaveText('150')
	await expect(current.locator('text').nth(1)).toHaveText('300')
	await expect(current.locator('line')).toHaveCount(4)
	await expect(current.locator('line[stroke-dasharray]')).toHaveCount(2)
	for (const text of await current.locator('text').all()) await expectLabelInside(svg, text, true)
	await svg.scrollIntoViewIfNeeded()
	const box = await svg.boundingBox()
	if (!box) throw new Error('Missing interactive graphic')
	await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5)
	await expect(hover.locator('text').first()).toHaveText('300')
	await expect(hover.locator('text').nth(1)).toHaveText('600')
	await expect(second.locator('g.text-white')).toHaveCount(0)
	await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.5)
	await expect(page.getByTestId('selected-point')).toHaveText('300,600')
	await page.getByTestId('change-graph').evaluate((button: HTMLButtonElement) => button.click())
	await expect(current.locator('text').nth(1)).toHaveText('450')
	await expect(hover).toHaveCount(0)
	await page.getByTestId('toggle-graph').click()
	await expect(svg).toHaveCount(0)
	await page.getByTestId('toggle-graph').click()
	await expect(svg.locator('g.text-white')).toHaveCount(0)
	await expect(svg.locator('g.text-primary text').nth(1)).toHaveText('450')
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
