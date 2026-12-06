import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { unsoapedSnapshot } from '../../shared/unsoaped/data'

const playerPath = `/unsoaped/${unsoapedSnapshot.player.steamId}`

test('recap routes, anchors and fixture-only content', async ({ page }) => {
	const statsRequests: string[] = []
	page.on('request', (request) => {
		const { pathname } = new URL(request.url())
		if (pathname.endsWith('/graphql') || pathname.startsWith('/api/'))
			statsRequests.push(request.url())
	})
	expect((await page.goto('/unsoaped'))?.status()).toBe(200)
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45_000,
	})
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Zeepkist\s*Unsoaped\./)
	await expect(page.locator('[data-concept]')).toHaveCount(84)
	await expect(page.locator('.block-award')).toHaveCount(38)
	await expect(page.locator('#a-mountain-of-medals img[src$="MED_Apex.png"]')).toBeVisible()
	await expect(page.locator('#a-mountain-of-medals .chart-plot svg').first()).toBeVisible()
	await expect(page.locator('#a-year-in-colour .chart-plot svg').first()).toBeVisible()
	await expect(
		page.locator('#a-year-that-never-stood-still .chart-plot svg').first(),
	).toBeVisible()
	await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /DINish/)
	await expect(page.locator('.hero-graphic img')).toHaveAttribute(
		'src',
		/cdn\.zeepki\.st\/thumbnails/,
	)
	await page.getByText('Chapters', { exact: true }).click()
	await page.getByRole('link', { name: 'The racing awards.' }).click()
	await expect(page).toHaveURL(/#racing-awards$/)
	await expect(page.locator('#the-record-machine')).toContainText(/most records submitted/i)
	await page.getByRole('link', { name: 'My recap' }).click()
	await expect(page).toHaveURL(/\/unsoaped\/me$/)
	await expect(page.locator('[data-concept]')).toHaveCount(94)
	await expect(page.getByText('SoapRacer, your year in downhill racing.')).toBeVisible()
	await expect(page.locator('#your-racing-calendar .vc-heatmap__cell').first()).toBeVisible({
		timeout: 15_000,
	})
	expect((await page.goto(playerPath))?.status()).toBe(200)
	await expect(page.locator('[data-concept]')).toHaveCount(94)
	for (const id of ['bad-id', '76561199999999998']) {
		expect((await page.goto(`/unsoaped/${id}`))?.status()).toBe(404)
		await expect(page.getByRole('heading', { name: 'Recap unavailable.' })).toBeVisible()
		await expect(page.getByRole('link', { name: 'Sample player recap' })).toHaveAttribute(
			'href',
			'/unsoaped/me',
		)
	}
	expect(statsRequests).toEqual([])
})

test('links, cards, playlist and ghost replay', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: async (url: string) => {
					sessionStorage.setItem('test-copied-link', url)
				},
			},
		})
	})
	await page.goto('/unsoaped/me#your-year-unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45_000,
	})
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		await page.evaluate(() => document.documentElement.clientWidth),
	)
	const recap = page.locator('#your-year-unsoaped')
	await recap.getByRole('button', { name: /Copy link/ }).click()
	await expect(recap.getByRole('status')).toHaveText('Link copied.')
	expect(await page.evaluate(() => sessionStorage.getItem('test-copied-link'))).toContain(
		`${playerPath}#your-year-unsoaped`,
	)
	const download = page.waitForEvent('download')
	await recap.getByRole('button', { name: /Save PNG/ }).click()
	const png = await download
	expect(png.suggestedFilename()).toMatch(/\.png$/)
	expect((await readFile((await png.path()) as string)).subarray(1, 4).toString()).toBe('PNG')

	const playlist = page.waitForEvent('download')
	await page
		.locator('#explore-your-tracks')
		.getByRole('button', { name: /Download featured playlist/ })
		.click()
	const file = await playlist
	expect(file.suggestedFilename()).toMatch(/\.zeeplist$/)
	const contents = JSON.parse(
		(await readFile((await file.path()) as string, 'utf8')).replace(/^\uFEFF/, ''),
	)
	expect(contents.levels.length).toBeGreaterThan(0)

	const replay = page.locator('#relive-your-best-runs')
	await replay.getByRole('button', { name: 'Play ghost replay' }).click()
	await expect(replay.getByRole('button', { name: 'Pause ghost replay' })).toBeVisible()
	await replay.getByRole('button', { name: 'Pause ghost replay' }).click()
	await replay.getByRole('slider').fill('12')
	await expect(replay.locator('output')).toHaveText('12.00 s')
})

test('native scroll, reduced motion and keyboard access', async ({ page, browserName }) => {
	await page.goto('/unsoaped')
	const skip = page.getByRole('link', { name: 'Skip to recap' })
	if (browserName === 'webkit') await skip.focus()
	else await page.keyboard.press('Tab')
	await expect(skip).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(page.locator('main')).toBeFocused()
	const frame = page.locator('#racing .chapter-frame')
	const supports = await page.evaluate(() => CSS.supports('animation-timeline: view()'))
	await expect(frame).toHaveCSS('position', supports ? 'sticky' : 'relative')
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await expect(frame).toHaveCSS('position', 'relative')
	await expect(page.locator('.lead-value')).toHaveText('4,286,142')
	await expect(page.locator('.lead-counter')).toBeHidden()
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		await page.evaluate(() => document.documentElement.clientWidth),
	)
})
