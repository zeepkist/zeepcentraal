import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { unsoapedFixture } from '../../app/components/unsoaped/story-content'
import { unsoapedSnapshot } from '../../shared/unsoaped/data'

const sharing = /^(Share|Copy link|Save PNG)( |$)/
const count = (scope: 'community' | 'player') => Object.keys(unsoapedSnapshot[scope].values).length
const playerPath = `/unsoaped/${unsoapedSnapshot.player.steamId}`

test('recap routes, anchors and fixture-only content', async ({ page }) => {
	const statsRequests: string[] = []
	const chartWarnings: string[] = []
	page.on('console', (message) => {
		if (
			/Failed to resolve component: (BarChart|DonutChart|FunnelChart|LineChart)\b/.test(
				message.text(),
			)
		) {
			chartWarnings.push(message.text().split('\n')[0] ?? message.text())
		}
	})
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
	await expect(page.locator('[data-concept]')).toHaveCount(count('community'))
	await expect(page.locator('.block-award').first()).toBeVisible()
	await expect(page.locator('#the-speed-demon .ranking-list li')).toHaveCount(3)
	await expect(page.locator('#in-a-league-of-their-own-award .ranking-list li')).toHaveCount(3)
	await expect(page.locator('#explore-the-years-tracks .preview-thumbnail')).toHaveCount(3)
	await expect(page.locator('#explore-the-years-tracks .playlist-group')).toHaveCount(3)
	const builderVotes = page.locator('#the-builders-felt-the-love')
	const voteLegend = builderVotes.locator('.ratings-legend')
	await expect(voteLegend.getByText('Neutral', { exact: true })).toBeVisible()
	await expect(voteLegend.getByText('794', { exact: true })).toBeVisible()
	await expect(
		voteLegend
			.locator('dt')
			.filter({ hasText: /^Positive$/ })
			.locator('svg'),
	).toHaveCSS('color', 'rgb(55, 124, 48)')
	await expect(
		voteLegend
			.locator('dt')
			.filter({ hasText: /^Very positive$/ })
			.locator('svg'),
	).toHaveCSS('color', 'rgb(0, 83, 57)')
	await expect(
		builderVotes.getByRole('list', { name: 'Highest Rated Levels' }).getByRole('link'),
	).toHaveCount(3)
	await expect(builderVotes.locator('.chart-plot svg').first()).toBeVisible()
	await expect(page.locator('#big-and-small .ranking-list li')).toHaveCount(3)
	await expect(page.locator('#big-and-small')).toContainText('47.85')
	await expect(page.locator('#track-size-extremes')).toContainText('34,464')

	await expect(page.locator('#bigger-than-last-year')).toHaveCount(0)
	await expect(page.locator('#the-speed-demon .ranking-list a').first()).toHaveAttribute(
		'href',
		/^\/user\/[0-9]{17}$/,
	)
	await expect(page.getByRole('button', { name: sharing })).toHaveCount(0)
	await expect(page.locator('summary').filter({ hasText: 'Share' })).toHaveCount(0)
	await expect(page.locator('#a-mountain-of-medals img[src$="MED_Apex.png"]')).toBeVisible()
	const funnel = page.locator('#a-mountain-of-medals .chart-plot svg')
	await expect(funnel).toBeVisible()
	await expect(funnel.locator('.vc-funnel-classic-shape')).toHaveCount(6)
	await expect(page.locator('#gravity-had-other-plans .chart-plot svg').first()).toBeVisible()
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
	await page.getByRole('link', { name: 'Player recap' }).click()
	await expect(page).toHaveURL(/\/unsoaped\/me$/)
	await expect(page.locator('[data-concept]')).toHaveCount(count('player'))
	await expect(
		page.getByText(`${unsoapedFixture.player.player.name}’s year in downhill racing.`),
	).toBeVisible()
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/justMaki\s*Unsoaped\./)
	await expect(page.locator('#your-racing-calendar')).toHaveCount(0)
	await expect(page.locator('#a-year-behind-the-wheel')).toContainText('224')
	await expect(page.locator('#a-year-behind-the-wheel')).toContainText('1,810')
	const monthLabels = page.locator('#your-busiest-month svg text')
	for (const month of [
		'Jan',
		'Feb',
		'Mar',
		'Apr',
		'May',
		'Jun',
		'Jul',
		'Aug',
		'Sep',
		'Oct',
		'Nov',
		'Dec',
	]) {
		await expect(monthLabels.filter({ hasText: new RegExp(`^${month}$`) })).toHaveCSS(
			'font-size',
			'16px',
		)
	}
	await expect(page.locator('#your-trophy-cabinet .chart-plot svg').first()).toBeVisible()
	await expect(page.locator('#medals .medal-backdrop img')).toHaveCount(6)
	await expect(page.locator('#creations .chapter-graphic a').first()).toHaveAttribute(
		'href',
		'/level/344D4D6CF6C385A88B3DB9F768624FE8',
	)
	await expect(page.locator('#you-built-it-they-raced-it')).toContainText('16,438')
	await expect(page.locator('#you-built-it-they-raced-it')).toContainText('75,062')

	await expect(page.locator('#your-biggest-improvement a[href^="/record/"]')).toHaveCount(2)
	await expect(page.locator('#building #your-highest-rated-creation a')).toHaveAttribute(
		'href',
		/^\/level\/[A-F0-9]{32}$/,
	)

	expect((await page.goto(playerPath))?.status()).toBe(200)
	await expect(page.locator('[data-concept]')).toHaveCount(count('player'))
	for (const id of ['bad-id', '00000000000000000']) {
		expect((await page.goto(`/unsoaped/${id}`, { waitUntil: 'commit' }))?.status()).toBe(404)
		await expect(page.getByRole('heading', { name: 'Recap unavailable.' })).toBeVisible()
		await expect(page.getByRole('link', { name: 'Player recap' })).toHaveAttribute(
			'href',
			'/unsoaped/me',
		)
	}
	expect(statsRequests).toEqual([])
	expect(chartWarnings).toEqual([])
})

test('playlist and published replay references remain available without sharing', async ({
	page,
}) => {
	await page.goto('/unsoaped/me#your-year-unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45_000,
	})
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		await page.evaluate(() => document.documentElement.clientWidth),
	)
	await expect(page.getByRole('button', { name: sharing })).toHaveCount(0)
	await expect(page.locator('summary').filter({ hasText: 'Share' })).toHaveCount(0)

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
	expect(contents.levels).toHaveLength(6)

	await expect(
		page.locator('#relive-your-best-runs').getByRole('link', { name: 'Open replay' }),
	).toHaveAttribute('href', /^\/record\/[1-9][0-9]*$/)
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
	const medals = page.locator('#medals .medal-backdrop')
	await expect(medals).toHaveAttribute('aria-hidden', 'true')
	await expect(medals.locator('img')).toHaveCount(6)
	const apex = medals.locator('[data-medal="apex"]')
	if (supports) {
		const [entry, exit] = await apex.evaluate(async (image) => {
			const intro = image.closest('.chapter-intro')
			if (!intro) throw new Error('Missing medal chapter')
			const top = intro.getBoundingClientRect().top + window.scrollY
			const sample = async (position: number) => {
				window.scrollTo({ top: position, behavior: 'instant' })
				await new Promise((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(resolve)),
				)
				return getComputedStyle(image).transform
			}
			return [
				await sample(top - innerHeight * 0.8),
				await sample(top + intro.clientHeight - innerHeight * 0.2),
			]
		})
		expect(entry).not.toBe(exit)
	}

	await page.emulateMedia({ reducedMotion: 'reduce' })
	await expect(frame).toHaveCSS('position', 'relative')
	await expect(apex).toHaveCSS('animation-name', 'none')
	await expect(apex).toBeVisible()
	await expect(page.locator('.lead-value')).toHaveText(
		new Intl.NumberFormat('en-GB').format(
			Number(unsoapedSnapshot.community.values['the-year-in-numbers']?.[0]),
		),
	)
	await expect(page.locator('.lead-counter')).toBeHidden()
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		await page.evaluate(() => document.documentElement.clientWidth),
	)
})
