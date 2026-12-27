import { readFile } from 'node:fs/promises'

import { expect, type Page, test } from '@playwright/test'

import { storyScenes } from '../../app/components/unsoaped/story-scenes'
import { unsoapedSnapshot } from '../../shared/unsoaped/data'
import { unsoapedFixture } from '../unsoaped/fixture'

test.beforeEach(async ({ page }) => {
	await page.route(
		/^https:\/\/cdn\.zeepki\.st\/assets\/(?:blocks\/\d+|cosmetics\/(?:1|0\.5)\/(?:Hats\/Hat|Zeepkists\/Zeepkists)_\d+)\.avif$/,
		(route) => route.fulfill({ path: 'public/assets/medals/MED_Expert.png' }),
	)
})

test('archived recap and missing year', async ({ page }) => {
	await page.goto('/unsoaped?year=2026')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 60000,
	})
	await expect(page.getByRole('link', { name: 'Player recap' })).toHaveAttribute(
		'href',
		'/unsoaped/me?year=2026',
	)
	const missing = await page.goto('/unsoaped?year=2025')
	expect(missing?.status()).toBe(404)
	expect(missing?.headers()['cache-control']).toContain('no-store')
	await expect(page.getByRole('heading', { name: 'We skipped a lap!' })).toBeVisible()
})
const sharing = /^(Share|Copy link|Save PNG)( |$)/
const count = (scope: 'community' | 'player'): number =>
	unsoapedFixture[scope].chapters
		.flatMap((c) => storyScenes(scope, c).flatMap((scene) => scene.blocks))
		.filter((block) => !block.awardGroup || unsoapedSnapshot[scope].values[block.id]?.[0])
		.length
const playerPath = `/unsoaped/${unsoapedSnapshot.player.steamId}`

test('season standings fit and link to each quarter', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2027-01-02T12:00:00Z'))
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.goto('/unsoaped/?year=2024')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	for (const path of ['/unsoaped', playerPath]) {
		if (path === playerPath) {
			// Keep launch middleware on the browser clock when testing before launch.
			await page.evaluate((url) => {
				history.pushState(null, '', url)
				window.dispatchEvent(new PopStateEvent('popstate'))
			}, `${playerPath}?year=2024`)
			await expect(page.locator('.season-grid').first()).toContainText('Top 3%')
			const results = page.locator(
				'#your-track-of-the-week-journey-best-results .preview-item',
			)
			await expect(results).toHaveCount(3)
			for (const [index, card] of (await results.all()).entries()) {
				await card.scrollIntoViewIfNeeded()
				await expect(card.locator('.level-credit')).toContainText('Maker')
				await expect(card.locator('.level-thumbnail')).toBeVisible()
				await expect(card).toContainText('+0.126')
				await expect(
					card.getByRole('link', { name: 'View event leaderboard' }),
				).toHaveAttribute('href', `/totw/2024-w0${index + 1}`)
				expect(
					await card.evaluate((el) => el.scrollWidth - el.clientWidth),
				).toBeLessThanOrEqual(1)
			}
		}
		const cards = page.locator('.season-grid .preview-item')
		await expect(cards).toHaveCount(4)
		for (const [index, slug] of ['winter', 'spring', 'summer', 'autumn'].entries()) {
			const card = cards.nth(index)
			await card.scrollIntoViewIfNeeded()
			await expect(card.locator('h4 a')).toHaveText(new RegExp(slug + ' 2024', 'i'))
			await expect(card.locator('h4 a')).toHaveAttribute('href', `/totw/overall/2024-${slug}`)
			await expect(card.locator('h5')).toHaveText(index === 3 ? 'Provisional' : 'Final')
			await expect(card).toContainText(path === playerPath ? 'Top 3%' : 'Third')
			expect(
				await card.evaluate((el) => el.scrollWidth - el.clientWidth),
			).toBeLessThanOrEqual(1)
		}
	}
})

async function finishRecap(page: Page): Promise<void> {
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	await page.locator('.story-chapter, .story-footer').evaluateAll(async (sections) => {
		for (const section of sections) {
			section.scrollIntoView({ behavior: 'instant', block: 'start' })
			await new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			)
		}
	})
	await expect(page.locator('.chapter-menu')).toBeVisible()
}

test('chapter completion is separate for community and shared across player recaps', async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.goto(`${playerPath}#your-year-unsoaped`)
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	await page.locator('.story-footer').scrollIntoViewIfNeeded()
	await expect(page.locator('.chapter-menu')).toHaveCount(0)
	await finishRecap(page)
	await page.goto('/unsoaped/76561198000000002')
	await expect(page.locator('.chapter-menu')).toBeVisible()
	await expect(page.locator('#your-global-ranking strong')).toHaveText(['#32', '+20', '+30'])
	await page.goto('/unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	await expect(page.locator('.chapter-menu')).toHaveCount(0)
	await finishRecap(page)
	await page.reload()
	await expect(page.locator('.chapter-menu')).toBeVisible()
})

test('community and player covers show the track without the hero car', async ({ page }) => {
	for (const path of ['/unsoaped', playerPath]) {
		await page.goto(path)
		await expect(page.locator('.hero-graphic img')).toBeVisible()
		await expect(page.locator('.hero-car')).toHaveCount(0)
	}
})

test('both finish sheets fit below navigation at the end of the recap', async ({ page }) => {
	for (const path of ['/unsoaped', playerPath]) {
		await page.goto(path)
		await finishRecap(page)
		const sheet = page.locator('.finish-sheet')
		await expect(sheet.locator('h2')).toHaveText('2026 Unsoaped')
		await expect(sheet.locator('header img')).toHaveCount(0)
		await expect(sheet).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
		await expect(page.locator('.scene-layer').last()).toHaveAttribute('data-theme', 'ink')
		await expect(sheet).toHaveCSS('animation-name', /summary-fade/)
		await expect(sheet).toHaveCSS('opacity', '1')
		await expect(sheet.locator('.highlights dd')).toHaveCount(8)
		await expect(sheet.locator('.medals dd')).toHaveCount(6)
		await expect(sheet.locator('.medals dd').last()).toHaveText(
			path === '/unsoaped' ? '7,758' : '422',
		)
		await expect(sheet.locator('.identity')).toHaveText(
			path === '/unsoaped' ? 'Zeepkist Community' : 'justMaki',
		)
		await expect(sheet.locator('.highlights dd').first()).toHaveText(
			path === '/unsoaped' ? '771' : '#32',
		)
		await page.evaluate(() =>
			window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
		)
		expect(
			await sheet.evaluate((el) => {
				const { top, bottom } = el.getBoundingClientRect()
				const nav = document.querySelector('.story-nav')?.getBoundingClientRect()
				if (!nav) return false
				return (
					Math.abs(top - nav.bottom) < 2 &&
					Math.abs(bottom - innerHeight) < 2 &&
					el.scrollHeight <= el.clientHeight + 1 &&
					el.scrollWidth <= el.clientWidth + 1
				)
			}),
		).toBe(true)
	}
})
test('medal mountain accumulates as you scroll', async ({ page }) => {
	await page.goto('/unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45_000,
	})
	test.skip(!(await page.evaluate(() => CSS.supports('animation-timeline: view()'))))
	const mountain = page.locator('.medal-mountain')
	await expect(page.locator('.medal-intro strong')).toHaveText(['Expert', 'Apex'])
	await expect(mountain.locator('.tier-name')).toHaveText('Medals awarded this year')
	const medalTotals = page.locator('#adventure-awaits')
	await expect(medalTotals).toHaveCSS('grid-column', '1 / -1')
	await expect(medalTotals.locator('.medal-image')).toHaveCount(5)
	const apex = page.locator('#medals .scene-figure')
	await expect(apex.locator('img')).toHaveAttribute('src', '/assets/medals/MED_Apex.png')
	await expect(apex.locator('strong')).toHaveText('7,758')
	await expect(
		page.locator(
			'#beyond-author-time, #the-elite-club, #a-mountain-of-medals > .block-description',
		),
	).toHaveCount(0)
	expect(
		await medalTotals.locator('dd').evaluateAll((cells) => {
			const rows = new Set(cells.map((cell) => cell.getBoundingClientRect().top))
			return rows.size === 1 && cells.every((cell) => cell.scrollWidth <= cell.clientWidth)
		}),
	).toBe(true)
	await expect(medalTotals.locator('.medal-image').first()).toHaveAttribute(
		'src',
		'/assets/medals/MED_Bronze.png',
	)
	await expect(medalTotals.locator('dt')).toHaveText([
		'Bronze medals',
		'Silver medals',
		'Gold medals',
		'Author medals',
		'Expert medals',
	])
	await expect(medalTotals.locator('dd')).toHaveText([
		'8,835',
		'25,815',
		'101,224',
		'57,664',
		'30,418',
	])
	await expect(mountain.locator('.pile img[data-tier="Bronze"]')).toHaveCount(14)
	await expect(mountain.locator('.pile img[data-tier="Gold"]')).toHaveCount(157)
	const scrollToProgress = async (progress: number): Promise<void> => {
		await mountain.evaluate((element, fraction) => {
			const top = element.getBoundingClientRect().top + window.scrollY
			window.scrollTo(
				0,
				top + (element.getBoundingClientRect().height - innerHeight) * fraction,
			)
		}, progress)
		await page.waitForTimeout(150)
	}
	await scrollToProgress(0.45)
	await expect(mountain.locator('.mountain-frame')).toHaveCSS('overflow-y', 'visible')
	await expect(mountain.locator('.pile')).toHaveCSS('overflow-y', 'visible')
	await expect(mountain.locator('.pile img').nth(0)).toHaveCSS('opacity', '1')
	await expect(mountain.locator('.pile img[data-tier="Apex"]').first()).toHaveCSS('opacity', '0')
	const counter = mountain.locator('.tier-count .animated-label')
	const halfwayCount = Number(((await counter.textContent()) ?? '').replaceAll(',', ''))
	await scrollToProgress(0.99)
	await expect(mountain.locator('.pile img').nth(0)).toHaveCSS('opacity', '1')
	await expect(mountain.locator('.pile img[data-tier="Apex"]').first()).not.toHaveCSS(
		'opacity',
		'0',
	)
	const finalCount = Number(((await counter.textContent()) ?? '').replaceAll(',', ''))
	expect(finalCount).toBeGreaterThan(halfwayCount)
	await scrollToProgress(1)
	await expect
		.poll(() =>
			mountain.locator('.pile').evaluate((pile) => {
				const frame = pile.getBoundingClientRect()
				return (
					Math.abs(frame.width - innerWidth) < 2 &&
					Array.from(pile.querySelectorAll('img')).every((image) => {
						const rect = image.getBoundingClientRect()
						return (
							rect.width > 0 &&
							rect.top >= frame.top - 1 &&
							rect.bottom <= frame.bottom + 1 &&
							rect.left >= frame.left - 1 &&
							rect.right <= frame.right + 1
						)
					})
				)
			}),
		)
		.toBe(true)
})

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
		if (pathname === '/api/session' || pathname === '/api/unsoaped') return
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
	await expect(
		page.locator('#explore-the-years-tracks .track-previews .level-thumbnail'),
	).toHaveCount(3)
	await expect(page.locator('#explore-the-years-tracks .playlist-group')).toHaveCount(3)
	const builderVotes = page.locator('#the-builders-felt-the-love')
	const voteLegend = builderVotes.locator('.ratings-legend')
	await expect(voteLegend.locator('dt')).toHaveText([
		'Very positive',
		'Positive',
		'Neutral',
		'Negative',
		'Very negative',
	])
	await expect(voteLegend.getByText('Neutral', { exact: true })).toBeVisible()
	await expect(voteLegend.getByText('794', { exact: true })).toBeVisible()
	await expect(
		voteLegend
			.locator('dt')
			.filter({ hasText: /^Positive$/ })
			.locator('svg'),
	).toHaveCSS('color', 'rgb(62, 95, 37)')
	await expect(
		voteLegend
			.locator('dt')
			.filter({ hasText: /^Very positive$/ })
			.locator('svg'),
	).toHaveCSS('color', 'rgb(22, 88, 75)')
	await expect(
		builderVotes.getByRole('list', { name: 'Highest Rated Levels' }).getByRole('link'),
	).toHaveCount(3)
	await expect(builderVotes.locator('.chart-plot svg').first()).toBeVisible()
	await expect(page.locator('#big-and-small .block-grid li')).toHaveCount(6)
	await expect(page.locator('#big-and-small')).toContainText('47.85')
	await expect(page.locator('#track-size-extremes')).toContainText('34,464')

	await expect(page.locator('#bigger-than-last-year')).toHaveCount(0)
	await expect(page.locator('#the-speed-demon .ranking-list a').first()).toHaveAttribute(
		'href',
		/^\/user\/[0-9]{17}$/,
	)
	await expect(page.getByRole('button', { name: sharing })).toHaveCount(0)
	await expect(page.locator('summary').filter({ hasText: 'Share' })).toHaveCount(0)
	await expect(page.locator('#a-mountain-of-medals .mountain-frame')).toHaveCount(1)
	for (const [tier, count] of Object.entries({
		Bronze: 14,
		Silver: 40,
		Gold: 157,
		Author: 90,
		Expert: 47,
		Apex: 12,
	})) {
		await expect(
			page.locator(`#a-mountain-of-medals .pile img[data-tier="${tier}"]`),
		).toHaveCount(count)
	}

	await expect(page.locator('#gravity-had-other-plans .chart-plot svg').first()).toBeVisible()
	await expect(
		page.locator('#a-year-that-never-stood-still .chart-plot svg').first(),
	).toBeVisible()
	await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /DINish/)
	await expect(page.locator('.hero-graphic img')).toHaveAttribute(
		'src',
		/cdn\.zeepki\.st\/thumbnails/,
	)
	await expect(page.locator('.chapter-menu')).toHaveCount(0)
	await finishRecap(page)
	await page.getByText('Chapters', { exact: true }).click()
	await page.getByRole('link', { name: 'Born to Race.' }).click()
	await expect(page).toHaveURL(/#racing-awards$/)
	await expect(page.locator('#the-record-machine')).toContainText(/most records submitted/i)
	await page.getByRole('link', { name: 'Player recap' }).click()
	await expect(page).toHaveURL(/\/unsoaped\/me\?year=2026$/)
	await expect(page.getByRole('button', { name: 'Sign in with Steam' })).toBeVisible()
	await page.goto(playerPath)
	await expect(page.locator('.chapter-menu')).toHaveCount(0)
	await expect(page.locator('[data-concept]')).toHaveCount(count('player'))
	await expect(page.locator('#racing [data-scene="racing"] img')).toHaveCount(3)
	await expect(page.locator('#building [data-scene="building"] img')).toHaveCount(3)
	await expect(page.locator('#events [data-scene="awards"] img')).toHaveCount(2)
	await expect(
		page.getByText(`${unsoapedFixture.player.player.name}’s year in downhill racing.`),
	).toBeVisible()
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(/justMaki\s*Unsoaped\./)
	const fingerprint = page.locator('#your-voting-fingerprint')
	const fingerprintKey = fingerprint.locator('.distribution-chart .ratings-legend')
	await expect(fingerprint.locator('.distribution-chart .chart-plot svg')).toBeVisible()
	await expect(fingerprintKey.locator('.rating-icon svg')).toHaveCount(5)
	await expect(fingerprintKey.locator('dt')).toHaveText([
		'Very positive',
		'Positive',
		'Neutral',
		'Negative',
		'Very negative',
	])
	await expect(fingerprintKey.getByText('Neutral', { exact: true })).toBeVisible()
	await expect(fingerprint.getByText('Votes cast', { exact: true })).toBeVisible()
	await expect(fingerprint.getByText('39', { exact: true })).toBeVisible()
	await expect(
		fingerprint.getByText('Positive share of all votes', { exact: true }),
	).toBeVisible()
	await expect(fingerprint.getByText('51.28%', { exact: true })).toBeVisible()
	await expect(page.locator('#supporting-the-builders')).toHaveCount(0)

	await expect(page.locator('#your-racing-calendar')).toHaveCount(0)
	await expect(page.locator('#racing .scene-figure').filter({ hasText: '224' })).toHaveCount(1)
	await expect(page.locator('#a-year-behind-the-wheel')).not.toContainText('224')
	await expect(page.locator('#a-year-behind-the-wheel')).not.toContainText('1,810')
	await expect(page.locator('#your-year-in-numbers')).toContainText('1,810')
	await expect(page.locator('#your-hall-of-fame-placements')).toHaveCount(0)
	const monthLabels = page.locator('#your-busiest-month .chart-legend dt')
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
		await expect(monthLabels.getByText(month, { exact: true })).toBeVisible()
	}
	await expect(page.locator('#your-trophy-cabinet .chart-plot svg').first()).toBeVisible()
	await expect(page.locator('#medals .medal-backdrop img')).toHaveCount(6)
	await expect(page.locator('#creations .chapter-graphic a').first()).toHaveAttribute(
		'href',
		'/level/344D4D6CF6C385A88B3DB9F768624FE8',
	)
	await expect(page.locator('#creations')).toContainText('16,438')
	await expect(page.locator('#creations')).toContainText('75,062')

	await expect(page.locator('#your-biggest-improvement a[href^="/record/"]')).toHaveCount(2)
	const creations = page.locator('#creations .chapter-blocks > article > h3')
	await expect
		.poll(async () => (await creations.allTextContents()).slice(0, 5))
		.toEqual([
			'Your Levels in Numbers',
			'Your Most Replayed Levels',
			'Your Highest Rated Levels',
			'Your Most Played Levels',
			'Levels Published This Year',
		])
	await expect(page.locator('#creations #your-highest-rated-creation a').first()).toHaveAttribute(
		'href',
		/^\/level\/[A-F0-9]{32}$/,
	)

	expect((await page.goto(playerPath))?.status()).toBe(200)
	await expect(page.locator('[data-concept]')).toHaveCount(count('player'))
	for (const id of ['bad-id', '00000000000000000']) {
		const missing = await page.goto(`/unsoaped/${id}`, { waitUntil: 'commit' })
		expect(missing?.status()).toBe(404)
		expect(missing?.headers()['cache-control']).toContain('no-store')
		await expect(
			page.getByRole('heading', { name: 'Room for one more on the grid!' }),
		).toBeVisible()
		await expect(page.getByRole('link', { name: 'See the community recap' })).toHaveAttribute(
			'href',
			'/unsoaped',
		)
	}
	expect(statsRequests).toEqual([])
	expect(chartWarnings).toEqual([])
})

test('playlist and published replay references remain available without sharing', async ({
	page,
}) => {
	await page.goto(`${playerPath}#your-year-unsoaped`)
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45_000,
	})
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		await page.evaluate(() => document.documentElement.clientWidth),
	)
	await expect(page.getByRole('button', { name: sharing })).toHaveCount(0)
	await expect(page.locator('summary').filter({ hasText: 'Share' })).toHaveCount(0)

	await expect(page.locator('#block-by-block')).toHaveCount(0)
	await expect(page.locator('#you-built-it-they-raced-it dt')).toHaveText([
		'Publications',
		'Personal Bests on your levels',
		'Blocks placed',
	])
	await expect(page.locator('#creations')).toContainText('70,537')
	await expect(page.locator('#explore, .playlist, #relive-your-best-runs')).toHaveCount(0)
	await expect(page.locator('#racing #your-global-ranking strong')).toHaveText([
		'#32',
		'+146,890',
		'+2,974,650',
	])
	await page.goto('/unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	const playlist = page.waitForEvent('download')
	await page
		.locator('#explore-the-years-tracks')
		.getByRole('button', { name: /Download featured playlist/ })
		.click()
	const file = await playlist
	expect(file.suggestedFilename()).toMatch(/\.zeeplist$/)
	const contents = JSON.parse(
		(await readFile((await file.path()) as string, 'utf8')).replace(/^\uFEFF/, ''),
	)
	expect(contents.levels).toHaveLength(6)

	await expect(
		page.locator('#relive-the-best-runs').getByRole('link', { name: 'Open replay' }).first(),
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
	for (const [chapter, art, texture] of [
		['racing', 'racing', 'none'],
		['building', 'building', 'none'],
		['racing-awards', 'awards', /\/unsoaped\/found-footage-wall\.png/],
	] as const) {
		const section = page.locator(`#${chapter}`)
		await section.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
		await expect(section).toHaveAttribute('data-current', 'true')
		await expect(section).toHaveCSS('background-image', 'none')
		await expect(page.locator('.scene-layer').last()).toHaveCSS('background-image', texture)
		const backdrop = section.locator(`[data-scene="${art}"]`)
		await expect(backdrop).toHaveAttribute('aria-hidden', 'true')
		await expect(backdrop.locator('[data-layer="main"]')).toHaveCount(1)
		await backdrop.locator('[data-layer="main"]').scrollIntoViewIfNeeded()
		await expect
			.poll(() =>
				backdrop
					.locator('img')
					.evaluateAll((images) =>
						images.every(
							(image) =>
								image instanceof HTMLImageElement &&
								image.complete &&
								image.naturalWidth > 0,
						),
					),
			)
			.toBe(true)
	}

	const medals = page.locator('#medals .medal-backdrop')
	await expect(medals).toHaveAttribute('aria-hidden', 'true')
	await expect(medals.locator('img')).toHaveCount(6)
	const apex = medals.locator('[data-medal="apex"]')
	const racingArt = frame.locator('[data-scene="racing"] [data-layer="main"]')
	for (const piece of supports ? [apex, racingArt] : []) {
		const [entry, exit] = await piece.evaluate(async (image) => {
			const intro = image.closest('.chapter-intro')
			if (!intro) throw new Error('Missing medal chapter')
			const top = intro.getBoundingClientRect().top + window.scrollY
			const sample = async (position: number): Promise<string> => {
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
	await expect(racingArt).toHaveCSS('animation-name', 'none')
	await expect(apex).toBeVisible()
	await expect(page.locator('#the-year-in-numbers .lead-value')).toHaveText(
		new Intl.NumberFormat('en-GB').format(
			Number(unsoapedSnapshot.community.values['the-year-in-numbers']?.[0]),
		),
	)
	await expect(page.locator('#the-year-in-numbers .lead-counter').first()).toBeHidden()
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		await page.evaluate(() => document.documentElement.clientWidth),
	)
})

test('story scenes snap below navigation, reveal their copy and replay on return', async ({
	page,
}) => {
	await page.goto('/unsoaped?year=2026')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	await expect(page.locator('html')).toHaveCSS('scroll-snap-type', 'y mandatory')
	await expect(page.locator('.scene-stamp, .scene-lead svg, .scene-lead img')).toHaveCount(0)
	await expect(page.locator('#every-kind-of-road .surface-distance')).toHaveCount(7)
	await expect(page.locator('#the-year-in-numbers')).not.toContainText('Active players')
	const scenes = page.locator('#racing .story-scene')
	const second = scenes.nth(1)
	await expect(second).toHaveCSS('scroll-snap-stop', 'always')
	const phrase = second.locator('[data-enter="phrase"]')
	for (const target of [second, scenes.first(), second]) {
		await target.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
		await expect
			.poll(() =>
				target.evaluate((el) =>
					Math.abs(
						el.getBoundingClientRect().top -
							(document.querySelector('.story-nav')?.getBoundingClientRect().bottom ??
								0),
					),
				),
			)
			.toBeLessThan(2)
		if (target === second) await expect(phrase).toHaveAttribute('data-shown', 'true')
		else await expect(phrase).not.toHaveAttribute('data-shown', 'true')
	}
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await expect(phrase.locator('span').first()).toHaveCSS('animation-name', 'none')
	await expect(phrase).toHaveCSS('opacity', '1')
})

test('chapter entrances finish, reset offscreen and replay in both directions', async ({
	page,
}) => {
	await page.goto('/unsoaped')
	const root = page.locator('.unsoaped-story')
	await expect(root).toHaveAttribute('data-active', 'lime', { timeout: 30000 })
	const heading = page.locator('#racing-heading')
	const move = (fraction: number): Promise<void> =>
		heading.evaluate((el, y) => {
			window.scrollBy({
				top: el.getBoundingClientRect().top - innerHeight * y,
				behavior: 'instant',
			})
		}, fraction)
	// Sample positions between snap points to check the exact reveal threshold.
	await page.addStyleTag({ content: 'html {scroll-snap-type:none!important}' })
	await move(0.84)
	await expect(heading).not.toHaveAttribute('data-shown', 'true')
	await expect(root).toHaveAttribute('data-active', 'lime')
	await expect(page.locator('#racing')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
	await move(0.7)
	await expect(root).toHaveAttribute('data-active', 'violet')
	await expect(page.locator('.story-hero')).toHaveCSS('opacity', '0')
	const layer = page.locator('.scene-layer').last()
	await expect(layer).toHaveCSS('position', 'fixed')
	await expect(layer).toHaveCSS('inset', '0px')
	await expect(heading).toHaveAttribute('data-shown', 'true')
	await expect(heading).toHaveCSS('animation-duration', '0.6s')
	await move(0.4)
	await expect(page.locator('#racing .chapter-copy p')).toHaveCSS('animation-delay', '0.06s')
	await expect(heading).toHaveCSS('opacity', '1')
	await expect(root).toHaveAttribute('data-active', 'violet')
	await move(-1)
	await expect(heading).not.toHaveAttribute('data-shown', 'true')
	await move(0.35)
	await expect(heading).toHaveAttribute('data-shown', 'true')
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
	await expect(root).toHaveAttribute('data-active', 'lime')
	await expect(page.locator('.scene-layer').last()).toHaveCSS(
		'background-color',
		'rgb(230, 255, 85)',
	)
	await page.locator('#building').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
	await expect(root).toHaveAttribute(
		'data-active',
		(await page.locator('#building').getAttribute('data-theme')) ?? '',
	)
})

test('motion preference persists across player and community anchors', async ({ page }) => {
	await page.goto(`${playerPath}#your-year-unsoaped`)
	const toggle = page.getByRole('button', { name: 'Reduced Motion' })
	await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: 30000 })
	await toggle.click()
	await expect(toggle).toHaveAttribute('aria-pressed', 'true')
	await page.goto('/unsoaped#medals')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
	await expect(toggle).toHaveAttribute('aria-pressed', 'true')
	await expect(page.locator('#medals-heading')).toBeInViewport()
	await expect(page.locator('#medals-heading')).toHaveCSS('animation-name', 'none')
	// Locator.click scrolls the sticky control into view and snaps away before pointerdown.
	const box = await toggle.boundingBox()
	if (!box) throw new Error('Missing motion toggle')
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
	await expect(toggle).toHaveAttribute('aria-pressed', 'false')
	await expect(page.locator('#medals-heading')).toBeInViewport()
	await expect(page.locator('#medals-heading')).toHaveAttribute('data-shown', 'true')
})

test('cover artwork can extend past its intro and keeps moving after it', async ({ page }) => {
	await page.goto('/unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45000,
	})
	await page.addStyleTag({ content: 'html {scroll-snap-type:none!important}' })
	for (const id of ['racing', 'building', 'medals', 'racing-awards']) {
		const intro = page.locator(`#${id} .chapter-intro`)
		const result = await intro.evaluate(async (element) => {
			const top = element.getBoundingClientRect().top + scrollY
			const image = element.querySelector('img')
			if (!image) throw new Error('Missing cover artwork')
			const sample = async (offset: number): Promise<string> => {
				scrollTo({
					top: top + element.clientHeight + innerHeight * offset,
					behavior: 'instant',
				})
				await new Promise((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(resolve)),
				)
				return getComputedStyle(image).transform
			}
			return {
				overflow: getComputedStyle(element).overflow,
				before: await sample(-0.4),
				after: await sample(0.1),
				supported: CSS.supports('animation-timeline: view()'),
			}
		})
		expect(result.overflow).toBe('visible')
		if (result.supported) expect(result.before).not.toBe(result.after)
	}
})

test('level links share one thumbnail and caption across both recaps', async ({ page }) => {
	for (const path of ['/unsoaped', playerPath]) {
		await page.goto(path)
		await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
		const copy = await page.locator('.unsoaped-story').allInnerTexts()
		const withoutEventNames = copy
			.join(' ')
			.replace(/\bTrack of the (?:Day|Week|Month)\b/g, ' ')
		expect(withoutEventNames).not.toMatch(/\b(?:maps?|tracks?|mappers?)\b/i)
		const metrics = page.locator('.featured-block .metric-grid:not(:has(.level-card))')
		expect(
			await metrics.evaluateAll(
				(grids) =>
					grids.length > 0 &&
					grids.every((grid) => {
						if (!(grid instanceof HTMLElement)) return false
						const rows = new Map<number, HTMLElement[]>()
						for (const item of grid.querySelectorAll<HTMLElement>(':scope > div')) {
							const row = rows.get(item.offsetTop) ?? []
							row.push(item)
							rows.set(item.offsetTop, row)
						}
						return [...rows.values()].every((row) => {
							const first = row[0]
							const last = row.at(-1)
							return (
								first &&
								last &&
								Math.abs(
									first.offsetLeft +
										last.offsetLeft +
										last.offsetWidth -
										2 * grid.offsetLeft -
										grid.clientWidth,
								) <= 2
							)
						})
					}),
			),
		).toBe(true)
		const blocks = page.locator('#building .block-grid')
		await expect(blocks.locator('.place')).toHaveText(['#1', '#2', '#3', '#4', '#5', '#6'])
		await expect(blocks.locator('img')).toHaveCount(6)
		await blocks.evaluate(async (grid) =>
			Promise.all(
				Array.from(grid.querySelectorAll('img'), (img) => {
					img.loading = 'eager'
					return img.decode()
				}),
			),
		)
		await expect(page.locator('#building')).not.toContainText('Rarest')
		const groups = page.locator('.ranked-grid')
		await expect(groups).toHaveCount(4)
		for (const group of await groups.all()) {
			const cards = group.locator('.level-card')
			const count = await cards.count()
			expect(count).toBeGreaterThan(0)
			expect(count).toBeLessThanOrEqual(6)
			await expect(group.locator('.level-place')).toHaveText(
				Array.from({ length: count }, (_, i) => `#${i + 1}`),
			)
			const boxes = await cards.evaluateAll((items) =>
				items.map((item) => item.getBoundingClientRect().toJSON()),
			)
			expect(
				boxes.every((box, index) =>
					boxes
						.slice(index + 1)
						.every((other) => box.right <= other.left || box.bottom <= other.top),
				),
			).toBe(true)
		}
		await expect(page.locator('.ranked-grid a.preview-link[href^="/record/"]')).toHaveCount(
			path === '/unsoaped' ? 3 : 0,
		)
		if (path === '/unsoaped') {
			const playlist = page.locator('.playlist')
			await expect(playlist.locator('.level-card .event-results')).toHaveCount(6)
			await expect(playlist.locator('a[href*="steamcommunity.com"]')).toHaveCount(0)
			await expect(
				playlist
					.locator('.level-card')
					.filter({ hasText: 'Treeline Escape' })
					.getByRole('link', { name: /Event results.*55 entries/ }),
			).toHaveAttribute('href', '/totd/2026-11-12')
		}
		const links = page.locator('.unsoaped-story a[href^="/level/"]')
		expect(await links.count()).toBeGreaterThan(0)
		expect(
			await links.evaluateAll((items) =>
				items.every(
					(link) =>
						link.closest('.level-card') &&
						link.querySelector('img.level-thumbnail') &&
						link.querySelector('.level-caption strong')?.textContent?.trim(),
				),
			),
		).toBe(true)
		expect(
			await page
				.locator('.hero-copy h1, .chapter-copy h2, .featured-block h3')
				.evaluateAll((items) =>
					items.every(
						(title) =>
							getComputedStyle(title).letterSpacing === 'normal' &&
							title.scrollWidth <= title.clientWidth + 1,
					),
				),
		).toBe(true)
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true,
		)
	}
})

test('GTR versions share one proportional bar in each racing chapter', async ({ page }) => {
	for (const [path, selector, parts] of [
		['/unsoaped', '#never-race-alone + #gtr-versions', 13],
		[playerPath, '#racing #gtr-versions', 12],
	] as const) {
		await page.goto(path)
		const chart = page.locator(selector)
		await expect(chart.locator('.version-key dt')).toHaveCount(parts)
		await expect(chart.locator('.version-key')).toContainText('GTR 1.9')
		await expect(chart.locator('.version-bar span')).toHaveCount(parts)
		const ratio = await chart
			.locator('.version-bar')
			.evaluate(
				(bar) =>
					(bar.children[bar.children.length - 2]?.getBoundingClientRect().width ?? 0) /
					bar.clientWidth,
			)
		expect(ratio).toBeCloseTo(parts === 13 ? 107503 / 1141839 : 1016 / 10853, 2)
	}
})
test('month keys fill complete rows on both recaps', async ({ page }) => {
	for (const path of ['/unsoaped', playerPath]) {
		await page.goto(path)
		await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true')
		const keys = page.locator('.month-viewport + .chart-legend')
		await expect(keys.first()).toBeAttached()
		for (const [width, columns] of [
			[1440, 6],
			[900, 4],
			[620, 3],
			[360, 2],
		] as const) {
			await page.setViewportSize({ width, height: 850 })
			for (const key of await keys.all()) {
				await expect(key.locator('.chart-stat')).toHaveCount(12)
				await expect
					.poll(() =>
						key.evaluate(
							(el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
						),
					)
					.toBe(columns)
			}
		}
	}
})
test('weekday charts, busiest cards and weekly room activity', async ({ page }) => {
	await page.goto('/unsoaped')
	await expect(page.locator('.unsoaped-story')).toHaveAttribute('data-ready', 'true', {
		timeout: 45_000,
	})
	const lobby = page.locator('#never-race-alone')
	await expect(
		page.locator('#a-year-that-never-stood-still + #records-by-weekday + #never-race-alone'),
	).toHaveCount(1)
	await expect(page.locator('#records-by-weekday .chart-stat')).toHaveCount(7)
	await expect(lobby.locator('.calendar button')).toHaveCount(16)
	await expect(lobby.locator('.calendar button span')).toHaveCount(108)
	await expect(lobby.locator('.ranking-list li')).toHaveCount(3)
	await expect(lobby.locator('a[href="/user/76561198679467221"]')).toHaveCount(0)
	await lobby.locator('.calendar button').last().click()
	await expect(lobby.locator('.week-total')).toContainText('6 Dec')
	await page.goto(playerPath)
	await expect(page.locator('#your-busiest-month .activity-card dd')).toHaveText([
		'March',
		'1,233',
	])
	await expect(page.locator('#your-busiest-day .activity-card dd')).toHaveText([
		'14 Jan 2026',
		'224',
	])
	await expect(page.locator('#your-busiest-day .v-charts-bar-rectangle')).toHaveCount(7)
	await expect(page.locator('#your-favourite-track .level-card')).toHaveCount(3)
	await expect(page.locator('#your-strongest-percentiles, #what-makes-you-unique')).toHaveCount(0)
	await expect(page.locator('#personality .chapter-intro .level-card')).toHaveCount(0)
	await expect(page.locator('#personality-heading')).toHaveText('Hall of Fame.')
	await expect(page.locator('#your-award-trophy-cabinet')).toHaveCount(0)
	await expect(page.locator('#personality .award-group')).toHaveCount(4)
	const award = page.locator('#standing-the-record-machine')
	await award.evaluate((el) => el.scrollIntoView({ block: 'center' }))
	await expect(award.locator('.lead-counter')).toHaveText('10,308')
	await expect(award).toContainText('Top 3.4%')
	const cards = page.locator('#personality .award-standing')
	expect(
		await cards.evaluateAll((items) =>
			items.every((card) => {
				const [value, percentile] = card.querySelectorAll('dd')
				return (
					value &&
					(!percentile ||
						(value.offsetLeft === percentile.offsetLeft &&
							value.offsetWidth === percentile.offsetWidth)) &&
					getComputedStyle(card).textAlign === 'center'
				)
			}),
		),
	).toBe(true)
	const offsets = await cards.evaluateAll((items) =>
		items.slice(0, 2).map((item) => getComputedStyle(item).marginTop),
	)
	expect(offsets).toEqual(
		(page.viewportSize()?.width ?? 0) >= 751 ? ['0px', '56px'] : ['0px', '0px'],
	)
	await expect(page.locator('#standing-the-speed-demon')).toContainText('229 km/h')
	await expect(page.locator('#competition #your-world-record-collection dt')).toHaveText([
		'World Records',
		'Podiums (Top 3)',
		'Top 6',
		'Top 12',
	])
})
