import { expect } from '@playwright/test'

import { test } from '../support/browser'

const season = '/super-league/season-777'
const round = `${season}/round-1`

test('keeps 24px below Super League navigation from first render', async ({ page }) => {
	await page.addInitScript(() => {
		const gaps = new Set<number>()
		Object.assign(window, { showcaseGaps: gaps })
		function measure() {
			const header = document.querySelector('[data-section-page-header]')
			const card = header?.nextElementSibling
			if (header && card && header.getBoundingClientRect().height) {
				gaps.add(card.getBoundingClientRect().top - header.getBoundingClientRect().bottom)
			}
			requestAnimationFrame(measure)
		}
		requestAnimationFrame(measure)
	})
	await page.goto('/super-league')
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
	await expect(page.locator('[data-zsl-showcase]')).toBeVisible()
	const gaps = await page.evaluate(() => Array.from(Reflect.get(window, 'showcaseGaps')))
	expect(gaps).toEqual([24])
})

test('server renders Super League showpieces with scoped results and covers', async ({
	request,
}) => {
	test.setTimeout(90_000)
	for (const [path, content, cover] of [
		['/super-league', 'Zeepkist Super League Results', 'android-chrome-192x192.png'],
		[season, '40 competitors', 'android-chrome-192x192.png'],
		[round, 'Preview player 1'],
		[`${round}/level-777`, 'View level leaderboard'],
		[`${round}/votes`, 'Preview voted level'],
		['/super-league/submit-level?roundId=777', '2 valid submissions', 'favicon-32x32.png'],
		['/super-league/vote?roundId=777', 'Voting closes', 'android-chrome-512x512.png'],
	]) {
		const response = await request.get(path)
		expect(response.status(), path).toBe(200)
		const html = (await response.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] ?? ''
		expect(html, path).toContain('data-section-page-header')
		expect(html.includes(content), `${path} renders ${content}`).toBe(true)
		if (path.endsWith('/votes')) {
			expect(html).toContain('Votes per level. Exact counts appear in the list below.')
			expect(html).toContain('>42</strong>')
		}
		if (cover) {
			const showcase = html.match(
				/<section[^>]*data-zsl-showcase[^>]*>[\s\S]*?<\/section>/,
			)?.[0]
			expect(showcase, path).toContain(cover)
		}
	}
})

test('round level grid fills three rows at desktop width and stays inside mobile viewport', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 900 })
	await page.goto(round)
	const cards = page.getByRole('link', { name: /Fixture hydration level/ })
	await expect(cards).toHaveCount(14)
	const rowCounts = await cards.evaluateAll((items) => {
		const counts = new Map<number, number>()
		for (const item of items) {
			const row = Math.round(item.getBoundingClientRect().top)
			counts.set(row, (counts.get(row) ?? 0) + 1)
		}
		return [...counts.values()]
	})
	expect(rowCounts).toEqual([4, 5, 5])
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme })
		await page.setViewportSize({ width: 375, height: 812 })
		await expect(page.getByRole('heading', { name: 'Podium' })).toBeVisible()
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
			375,
		)
	}
})

test('round podium keeps its leaders on another cursor page', async ({ page }) => {
	await page.goto(round)
	const podium = page.getByRole('heading', { name: 'Podium' }).locator('..')
	await expect(podium.getByRole('link', { name: /Preview player 1/ })).toBeVisible()
	await page.getByRole('button', { name: 'Next', exact: true }).click()
	await expect(
		page.getByRole('table').getByRole('link', { name: 'Page two player', exact: true }),
	).toBeVisible()
	await expect(podium.getByRole('link', { name: /Preview player 1/ })).toBeVisible()
	await page.reload()
	await expect(podium.getByRole('link', { name: /Preview player 1/ })).toBeVisible()
})

test('season archive shows four compact cards per row with the round media height', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 900 })
	await page.goto('/super-league')
	const seasons = page.locator('main a:has(h2)')
	await expect(seasons).toHaveCount(8)
	const positions = await seasons.evaluateAll((cards) =>
		cards.map((card) => Math.round(card.getBoundingClientRect().top)),
	)
	expect(positions.slice(0, 4)).toEqual(Array(4).fill(positions[0]))
	expect(positions.slice(4)).toEqual(Array(4).fill(positions[4]))
	expect(positions[4] ?? 0).toBeGreaterThan(positions[0] ?? 0)
	const seasonCard = seasons.first()
	await expect(seasonCard).toContainText('6 rounds')
	await expect(seasonCard).toContainText('3 competitors')
	const dateRow = seasonCard.locator('p', { has: page.locator('time') })
	const icon = await dateRow.locator('svg').boundingBox()
	const dates = await dateRow.locator('span').first().boundingBox()
	expect(icon).not.toBeNull()
	expect(dates).not.toBeNull()
	if (icon && dates) expect(icon.y + icon.height / 2).toBeCloseTo(dates.y + dates.height / 2, 1)
	await expect(seasonCard.locator('[data-shared-transition-source="media"]')).toHaveCSS(
		'height',
		'96px',
	)
	await seasonCard.click()
	await expect(page).toHaveURL(season)
	const roundCard = page.locator('main a:has(h3)').first()
	await expect(roundCard).toContainText('Round 1')
	await expect(roundCard).toContainText('14 levels')
	await expect(roundCard).toContainText('40 competitors')
	await expect(roundCard.locator('[data-shared-transition-source="media"]')).toHaveCSS(
		'height',
		'96px',
	)
})
