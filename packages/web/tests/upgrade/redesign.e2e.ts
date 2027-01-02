import { expect, type Locator, type Page } from '@playwright/test'

import { ADVENTURE_SERIES } from '../../app/utils/adventureSeries'
import { webAuthChannel } from '../../app/utils/authCoordination'
import { test } from '../support/browser'
import { fixtureAdventureScope } from './redesign-fixtures'

async function waitForHydration(page: Page) {
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
}

async function openHydrated(page: Page, path: string) {
	await page.goto(path, { waitUntil: 'commit' })
	await waitForHydration(page)
}

async function expectRecordRankPadding(page: Page) {
	const records = page.getByRole('region', { name: 'Personal Bests', exact: true })
	await records
		.getByRole('heading', { name: 'Personal Bests', exact: true })
		.scrollIntoViewIfNeeded()
	await expect(records.getByRole('columnheader', { name: 'Rank', exact: true })).toHaveCSS(
		'padding-left',
		'16px',
	)
	const rank = records.locator('tbody tr').first().locator('td').first().locator('a')
	await expect(rank).toHaveCSS('padding-left', '16px')
	const fits = await rank.evaluate((element) => {
		const probe = document.createElement('span')
		probe.style.cssText = 'display:inline-block;position:absolute;visibility:hidden'
		probe.textContent = '#1,000'
		element.append(probe)
		const style = getComputedStyle(element)
		const available =
			element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
		const textWidth = probe.getBoundingClientRect().width
		probe.remove()
		return available >= textWidth
	})
	expect(fits).toBe(true)
}

async function navigationGapTargets(tablist: Locator) {
	await tablist.getByRole('tab').first().scrollIntoViewIfNeeded()
	return tablist.evaluate((element) => {
		const [left, right] = element.querySelectorAll('[role="tab"]')
		if (!left || !right) throw new Error('Expected two navigation options')
		const leftBounds = left.getBoundingClientRect()
		const rightBounds = right.getBoundingClientRect()
		const gap = rightBounds.left - leftBounds.right
		const y = leftBounds.top + leftBounds.height / 2
		const targetAt = (portion: number) =>
			document.elementFromPoint(leftBounds.right + gap * portion, y)?.closest('a, button')
		return [Math.round(gap), targetAt(0.25) === left, targetAt(0.75) === right]
	})
}

async function refreshViewer(page: Page) {
	await page.evaluate((name) => {
		const channel = new BroadcastChannel(name)
		channel.postMessage('updated')
		channel.close()
	}, webAuthChannel)
}

test('Workshop renders its metadata and record links in initial HTML', async ({
	page,
	request,
}) => {
	const route = '/workshop/3809417598'
	const response = await request.get(route)
	expect(response.ok()).toBe(true)
	const html = (await response.text()).match(/<main[\s\S]*?<\/main>/)?.[0] ?? ''
	expect(html.match(/<h1[^>]*>.*?<\/h1>/)?.[0]).toContain('Fixture Workshop Pack')
	expect(html).toContain('2 KiB')
	expect(html).not.toContain('>Workshop ID<')
	expect(html).toContain('href="/record/9876"')

	await page.goto(route)
	const levels = page.getByRole('region', { name: 'Included Levels' })
	const heading = levels.getByRole('heading', { name: 'Included Levels', exact: true })
	await expect(heading.locator('..').getByText('4 levels', { exact: true })).toBeVisible()
	await expect(levels.getByRole('heading', { level: 3 })).toHaveCount(4)
	await expect(levels.getByRole('link', { name: /World Record/ }).first()).toHaveAttribute(
		'href',
		'/record/9876',
	)
	const card = levels.locator('article').first()
	await expect(card.locator('dt')).toHaveText(['Points', 'PBs', 'Records', 'Rating'])
	const grid = card.locator('..')
	await page.setViewportSize({ width: 1440, height: 900 })
	const getColumns = () =>
		grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length)
	await expect.poll(getColumns).toBe(4)
	await page.setViewportSize({ width: 390, height: 844 })
	await expect.poll(getColumns).toBe(1)
	const statRows = await card
		.locator('dl')
		.evaluate(
			(stats) =>
				new Set(Array.from(stats.children, (column) => column.getBoundingClientRect().top))
					.size,
		)
	expect(statRows).toBe(1)
	const playlist = card.getByRole('button', { name: 'Add to playlist', exact: true })
	await expect(playlist).toBeEnabled()
	await playlist.click()
	await card.getByRole('button', { name: 'Remove from playlist', exact: true }).click()
	await page.route('**/api/session', (route) =>
		route.fulfill({
			json: {
				user: { id: 42, steamId: '76561198000000042', steamName: 'Fixture Collector' },
				isAdmin: false,
				refreshAt: null,
			},
		}),
	)
	await page.route('**/api/favourite/fixture-hydration-level', (route) =>
		route.fulfill({ status: 204 }),
	)
	await refreshViewer(page)
	const favourite = card.getByRole('button', {
		name: 'Add Fixture hydration level to favourites',
	})
	await expect(favourite).toHaveClass(/text-pink-/)
	await favourite.click()
	await expect(
		card.getByRole('button', { name: 'Remove Fixture hydration level from favourites' }),
	).toBeVisible()
	await expect(page).toHaveURL(route)
})

async function checkSectionTabs(page: Page, path: string) {
	const font = Promise.withResolvers<void>()
	await page.route('**/DINish.woff2', async (route) => {
		await font.promise
		await route.continue()
	})
	await openHydrated(page, path)
	const tabs = page.locator('[data-section-page-header] a')
	await expect(tabs.first()).toBeVisible()
	const positions = () =>
		tabs.evaluateAll((links) =>
			links.map((tab) => {
				const { x, y, width, height } = tab.getBoundingClientRect()
				return [x, y, width, height]
			}),
		)
	const fallback = await positions()
	font.resolve()
	await page.evaluate(() => document.fonts.ready)
	expect(await positions()).toEqual(fallback)
	return { positions, fallback }
}

for (const path of ['/totd', '/totw', '/totm', '/super-league']) {
	test(`${path} navigation stays in place when DINish loads`, async ({ page }) => {
		await checkSectionTabs(page, path)
	})
}

test('Adventure tabs stay in place when DINish loads and series change', async ({ page }) => {
	const { positions, fallback } = await checkSectionTabs(page, '/adventure')
	for (const series of ['A', 'B']) {
		await page.getByRole('tab', { name: series, exact: true }).click()
		await expect(
			page.getByRole('heading', { name: `Series ${series}`, exact: true }),
		).toBeVisible()
		expect(await positions()).toEqual(fallback)
	}
})

test('Adventure series retain their URLs and standings in initial HTML', async ({
	page,
	request,
}) => {
	await Promise.all(
		ADVENTURE_SERIES.map(async ({ key, slug, prefix }) => {
			const response = await request.get(`/adventure/${slug}`)
			expect(response.ok(), `Series ${key}`).toBe(true)
			const main = (await response.text()).match(/<main[\s\S]*?<\/main>/)?.[0] ?? ''
			expect(main.match(/<h1[^>]*>.*?<\/h1>/)?.[0]).toContain(`Series ${key}`)
			expect(main.includes('Fixture Racer One'), `Series ${key} SSR standings`).toBe(true)
			expect(main).toContain(`${prefix}01`)
		}),
	)
	await openHydrated(page, '/adventure/a')
	await expect(page.getByRole('heading', { name: 'Series A', exact: true })).toBeVisible()
	const tabs = page.getByRole('tablist', { name: 'Adventure series' })
	await expect(tabs.getByRole('tab')).toHaveText([
		'Global',
		...ADVENTURE_SERIES.map(({ key }) => key),
	])
	await expect(tabs.getByRole('tab', { name: 'A', exact: true })).toHaveAttribute(
		'aria-selected',
		'true',
	)
	await expect(tabs.getByRole('tab', { name: 'A', exact: true })).toHaveCSS(
		'border-bottom-width',
		'2px',
	)
	expect(await navigationGapTargets(tabs)).toEqual([
		(await page.evaluate(() => innerWidth)) >= 640 ? 28 : 4,
		true,
		true,
	])
	await expect(page.getByText('Official levels', { exact: true })).toBeVisible()
	await expect(page.getByText('Players', { exact: true })).toBeVisible()
	await expect(page.getByText('Official series', { exact: true })).toHaveCount(0)
	await expect(page.getByRole('region', { name: 'Leaderboard', exact: true })).toBeVisible()
})

for (const width of [390, 1440]) {
	test(`Adventure and Track of the Day share title and showcase spacing at ${width}px`, async ({
		page,
	}) => {
		async function layout(surface: Page, heading: string) {
			const title = surface.getByRole('heading', { level: 1, name: heading, exact: true })
			await expect(title).toBeVisible()
			return title.evaluate(async (element) => {
				await document.fonts.ready
				const header = document.querySelector('[data-section-page-header]')
				const pageTitle = header?.firstElementChild
				const card = element.closest('section')
				if (!header || !pageTitle || !card)
					throw new Error('Expected page header and showcase card')
				return {
					pageTitleSize: getComputedStyle(pageTitle).fontSize,
					pageTitleWeight: getComputedStyle(pageTitle).fontWeight,
					pageTitleTop: Math.round(pageTitle.getBoundingClientRect().top),
					cardTop: Math.round(card.getBoundingClientRect().top),
					cardWidthDifference: Math.round(
						card.getBoundingClientRect().width - header.getBoundingClientRect().width,
					),
					cardRadius: getComputedStyle(card).borderTopLeftRadius,
					cardTitleSize: getComputedStyle(element).fontSize,
				}
			})
		}

		await page.setViewportSize({ width, height: 900 })
		await openHydrated(page, '/adventure')
		const adventure = await layout(page, 'Global Standings')
		const tournamentPage = await page.context().newPage()
		try {
			await tournamentPage.setViewportSize({ width, height: 900 })
			await openHydrated(tournamentPage, '/totd')
			const tournament = await layout(tournamentPage, 'Fixture Track')
			expect(adventure).toEqual(tournament)
			expect(adventure.pageTitleSize).toBe(width === 390 ? '30px' : '36px')
			expect(adventure.pageTitleWeight).toBe('700')
			expect(adventure.cardWidthDifference).toBe(0)
		} finally {
			await tournamentPage.close()
		}
	})
}

for (const [theme, width] of [
	['light', 390],
	['dark', 1440],
] as const) {
	for (const route of [
		'/workshop/3809417598',
		'/adventure/y',
		'/level/medal-fixture-level',
		'/user/76561198000000888',
	]) {
		test(`${route} fits ${width}px in ${theme} mode`, async ({ page, baseURL }) => {
			await page
				.context()
				.addCookies([{ name: 'colour_mode', value: theme, url: String(baseURL) }])
			await page.setViewportSize({ width, height: 860 })
			await openHydrated(page, route)
			await expect(page.locator('main h1')).toHaveCSS(
				'font-size',
				width === 390 ? '36px' : '60px',
			)
			await expect(page.locator('html')).toHaveClass(theme)
			const overflows = await page.evaluate(
				() => document.documentElement.scrollWidth > innerWidth + 1,
			)
			expect(overflows, `${route} at ${width}px`).toBe(false)
		})
	}
}

test('Adventure renders standings in SSR and accepts live updates after hydration', async ({
	page,
	request,
}) => {
	const response = await request.get('/adventure')
	expect(response.ok()).toBe(true)
	expect(await response.text()).toContain('Fixture Racer One')

	await page.routeWebSocket(/\/graphql$/, (socket) => {
		socket.onMessage((message) => {
			const event = JSON.parse(String(message))
			if (event.type === 'connection_init')
				socket.send(JSON.stringify({ type: 'connection_ack' }))
			if (
				event.type === 'subscribe' &&
				event.payload.query.includes('ZC_AdventureLeaderboardLive')
			) {
				socket.send(
					JSON.stringify({
						id: event.id,
						type: 'next',
						payload: {
							data: {
								adventureLeaderboard: fixtureAdventureScope(
									event.payload.variables.series,
									event.payload.variables.after,
									true,
								),
							},
						},
					}),
				)
			}
		})
	})
	await page.goto('/adventure')
	await waitForHydration(page)
	const directory = page.getByRole('list', { name: 'Adventure Series' })
	await expect(directory.getByText('24 levels', { exact: true })).toBeVisible()
	await expect(directory).toHaveCSS('max-height', 'none')
	await expect(page.getByText('Official series', { exact: true })).toBeVisible()
	const leaderboard = page.getByRole('region', { name: 'Leaderboard', exact: true })
	await expect(leaderboard.getByText('01:30.000', { exact: true })).toBeVisible({
		timeout: 15_000,
	})
	const incompleteRow = leaderboard.getByRole('row').filter({ hasText: 'Fixture Racer Two' })
	const remaining = incompleteRow.getByTitle('Remaining', { exact: true })
	await expect(remaining).toHaveText('1')
	await expect(remaining).toHaveCSS('font-size', '14px')
	const rowHeights = await leaderboard
		.locator('table')
		.evaluate((table) =>
			Array.from(
				table.querySelectorAll('tr[data-adventure-player]'),
				(row) => row.getBoundingClientRect().height,
			),
		)
	expect(Math.max(...rowHeights) - Math.min(...rowHeights)).toBeLessThan(1)
	await leaderboard
		.getByRole('button', { name: 'Show level times for Fixture Racer One' })
		.press('Enter')
	await leaderboard
		.getByRole('button', { name: 'Show level times for Fixture Racer Two' })
		.click()
	await expect(leaderboard.getByRole('button', { name: /Hide level times/ })).toHaveCount(2)
	await leaderboard.getByRole('button', { name: 'Next', exact: true }).click()
	await expect(leaderboard.getByText('Fixture Racer Four')).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Podium' })).toBeVisible()
	await expect(page.getByRole('link', { name: /Fixture Racer One/ })).toBeVisible()
})

test('Level sidebar remains present on Telemetry', async ({ page }) => {
	await openHydrated(page, '/level/medal-fixture-level')
	const tabs = page.getByRole('region', { name: 'Level detail sections' }).getByRole('tablist')
	expect(await navigationGapTargets(tabs)).toEqual([
		(await page.evaluate(() => innerWidth)) >= 640 ? 28 : 4,
		true,
		true,
	])
	const worldRecord = page.getByRole('region', { name: 'World Record', exact: true })
	await expect(worldRecord.locator('a[href="/record/9003"]')).toHaveCSS('font-size', '24px')
	const facts = page.locator('main dl').first()
	await expect(facts.locator('dt').nth(4)).toHaveText(/Track length/i)
	await expect(facts.locator('dt').nth(5)).toHaveText('Published')
	await expect(facts.locator('dd').nth(5).locator('time')).toHaveAttribute('datetime', /\d{4}/)
	await expect(page.getByRole('tab', { name: 'Records', exact: true })).toHaveCSS(
		'border-bottom-width',
		'2px',
	)
	await expect(page.getByRole('heading', { name: 'Player Ratings' })).toBeVisible()
	await expectRecordRankPadding(page)
	await page.getByRole('tab', { name: 'Telemetry' }).click()
	await expect(page.getByRole('heading', { name: 'Split Analysis' })).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Player Ratings' })).toBeVisible()
})

test('Level omits Workshop Items in initial HTML and after hydration when empty', async ({
	page,
	request,
}) => {
	const path = '/level/medal-fixture-level'
	const response = await request.get(path)
	expect(response.ok()).toBe(true)
	const main = (await response.text()).match(/<main[\s\S]*?<\/main>/)?.[0] ?? ''
	expect(main).not.toContain('id="level-workshop-heading"')
	await openHydrated(page, path)
	await expect(page.getByRole('region', { name: 'Workshop Items' })).toHaveCount(0)
})

test('Signed-in Adventure progress opens viewer times and downloads missing levels', async ({
	page,
}) => {
	await page.route('**/api/session', (route) =>
		route.fulfill({
			json: {
				user: { id: 2, steamId: '76561198000000001', steamName: 'Fixture Racer Two' },
				isAdmin: false,
				refreshAt: null,
			},
		}),
	)
	await page.route('**/api/adventure/playlist?*', (route) => {
		expect(new URL(route.request().url()).searchParams.get('missing')).toBe('true')
		return route.fulfill({ contentType: 'application/json', body: '{"levels":[]}' })
	})
	await openHydrated(page, '/adventure/a')
	await refreshViewer(page)
	const progress = page.getByTestId('adventure-progress')
	await expect(progress.getByText('23/24')).toBeVisible()
	await progress.getByRole('button', { name: 'View your level times' }).click()
	await expect(
		page.getByRole('button', { name: 'Hide level times for Fixture Racer Two' }),
	).toBeVisible()
	const download = page.waitForEvent('download')
	await progress.getByRole('button', { name: 'Download missing levels (1)' }).click()
	expect((await download).suggestedFilename()).toBe('zeepcentraal-adventure-a-missing.zeeplist')
})

test('Profile sidebar remains present on Records', async ({ page }) => {
	await openHydrated(page, '/user/76561198000000888')
	await expect(page.getByRole('heading', { name: 'Medal fixture' })).toBeVisible()
	await page.getByRole('tab', { name: 'Records', exact: true }).click()
	await expectRecordRankPadding(page)
	const sidebar = page.locator('aside')
	await expect(sidebar.getByRole('heading', { name: 'Level Ratings' })).toBeVisible()
	await expect(sidebar.getByRole('heading', { name: 'Medals Unlocked' })).toBeVisible()
	const donut = sidebar
		.getByRole('region', { name: 'Medals Unlocked' })
		.locator('.telemetry-donut')
	await expect(donut.locator('svg').first()).toBeVisible()
	await expect(donut.locator('.blur-3xl')).toHaveCount(0)
	const widthDifference = await donut.evaluate((chart) => {
		const parentWidth = chart.parentElement?.clientWidth ?? 0
		const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
		return Math.abs(chart.clientWidth - Math.min(parentWidth * 0.8, 15 * rem))
	})
	expect(widthDifference).toBeLessThan(1)
	await expect
		.poll(() =>
			donut.evaluate((chart) => {
				const bounds = [...chart.querySelectorAll('.v-charts-sector')].map((path) =>
					path.getBoundingClientRect(),
				)
				return bounds.length === 0
					? 0
					: (Math.max(...bounds.map(({ right }) => right)) -
							Math.min(...bounds.map(({ left }) => left))) /
							chart.clientWidth
			}),
		)
		.toBeGreaterThan(0.8)
	const legend = sidebar.getByRole('list', { name: 'Medals Unlocked' })
	await expect(donut.locator('.donut-chart__center').getByText('28', { exact: true })).toHaveCSS(
		'font-size',
		'24px',
	)
	const items = legend.getByRole('listitem')
	await expect(items).toHaveCount(7)
	const swatches = items.locator('span[style*="background-color"]')
	const segments = donut.locator('.v-charts-sector')
	await expect(swatches).toHaveCount(7)
	await expect(segments).toHaveCount(7)
	const { legendColours, chartColours } = await sidebar
		.getByRole('region', { name: 'Medals Unlocked' })
		.evaluate((section) => {
			const sample = document.createElement('span')
			const chartColours = Array.from(
				section.querySelectorAll('.v-charts-sector'),
				(node) => {
					sample.style.backgroundColor = node.getAttribute('fill') ?? ''
					return sample.style.backgroundColor
				},
			)
			const legendColours = Array.from(
				section.querySelectorAll('li span[style*="background-color"]'),
				(node) => getComputedStyle(node).backgroundColor,
			)
			return { legendColours, chartColours }
		})
	expect(legendColours).toEqual(chartColours)
	const cells = await items.filter({ hasNotText: 'No medal' }).evaluateAll((items) => ({
		columns: new Set(items.map((item) => Math.round(item.getBoundingClientRect().left))).size,
		rows: new Set(items.map((item) => Math.round(item.getBoundingClientRect().top))).size,
		widths: new Set(items.map((item) => Math.round(item.getBoundingClientRect().width))).size,
	}))
	expect(cells).toEqual({ columns: 2, rows: 3, widths: 1 })
	const noMedal = items.filter({ hasText: 'No medal' })
	await expect(noMedal).toHaveCSS('grid-column', '1 / -1')
	const tournaments = sidebar.getByRole('region', { name: 'Time Attack Tournaments' })
	const switcher = tournaments.getByRole('group', { name: 'Tournament type' })
	expect(
		await switcher.evaluate((node) => {
			const width = node.getBoundingClientRect().width
			const sectionWidth = node.parentElement?.getBoundingClientRect().width ?? 0
			return Math.abs(width - sectionWidth) < 1
		}),
	).toBe(true)
	await expect(switcher.getByRole('button')).toHaveText(['Day', 'Week', 'Month'])
	await expect(switcher.getByRole('button', { name: 'Day', pressed: true })).toBeVisible()
	for (const format of ['Week', 'Month', 'Day']) {
		await switcher.getByRole('button', { name: format }).click()
		await expect(switcher.getByRole('button', { name: format, pressed: true })).toBeVisible()
		await expect(tournaments.getByRole('heading', { name: /^Track of the/ })).toHaveCount(0)
	}
	const activeTrack = tournaments.getByRole('heading', { name: /Active fixture track/ })
	await expect(activeTrack).toHaveText(/^Live\s*Active fixture track$/)
	await expect(activeTrack.getByText('Live', { exact: true })).toHaveClass(/bg-success/)
	await expect(tournaments.getByRole('heading', { name: /Ended fixture track/ })).toHaveText(
		'Ended fixture track',
	)
	await expect(page.locator('html')).toHaveCSS('overflow-y', 'scroll')
	await expect(sidebar.getByRole('heading', { name: 'Super League' })).toBeVisible()
})

test('Profile switches season and career chart metrics independently', async ({ page }) => {
	await openHydrated(page, '/user/76561198000000888')
	const career = page.getByRole('region', { name: 'Career Progression' })
	const points = career.getByRole('tablist', { name: 'Point history metric' })
	const standing = career.getByRole('tablist', { name: 'Standing history metric' })
	await points.getByRole('tab', { name: 'Total points' }).click()
	await expect(career.getByRole('heading', { name: 'Total points' })).toBeVisible()
	await expect(standing.getByRole('tab', { name: 'Global rank' })).toHaveAttribute(
		'aria-selected',
		'true',
	)
	await standing.getByRole('tab', { name: 'World records' }).click()
	await expect(career.getByRole('heading', { name: 'World records' })).toBeVisible()
	await expect(points.getByRole('tab', { name: 'Total points' })).toHaveAttribute(
		'aria-selected',
		'true',
	)
	const season = page.getByRole('combobox', { name: 'Super League season' })
	const rounds = page.getByRole('table', { name: 'Round Results' })
	await season.scrollIntoViewIfNeeded()
	await expect(season).toHaveText('Season 8')
	await expect(rounds.getByRole('row')).toHaveCount(7)
	await season.click()
	await page.getByRole('option', { name: 'Season 7' }).click()
	await expect(rounds.getByText('Season 7 · Round 6')).toBeVisible()
	await expect(rounds.getByRole('row')).toHaveCount(7)
})

test('Level rating controls require a PB and send votes through Nuxt', async ({ page }) => {
	let user = { id: 42, steamId: '76561198000000042', steamName: 'Fixture Voter' }
	let record = null as {
		id: number
		medal: number
		time: number
		dateCreated: string
		levelId: number
		userId: number
		user: typeof user
		userPointContributions: { nodes: [] }
	} | null
	let value: number | undefined
	await page.route('**/api/session', (route) =>
		route.fulfill({ json: { user, isAdmin: false, refreshAt: null } }),
	)
	await page.route('**/graphql', (route) => {
		const request = route.request()
		const body = request.postDataJSON()
		if (
			body?.operationName !== 'ZC_LevelViewerBest' &&
			!body?.query?.includes('query ZC_LevelViewerBest(')
		)
			return route.fallback()
		return route.fulfill({
			headers: {
				'access-control-allow-origin': new URL(page.url()).origin,
				'access-control-allow-credentials': 'true',
			},
			json: {
				data: {
					personalBestGlobalByUserIdAndLevelId: record && { record },
					viewerVote: value == null ? null : { value },
				},
			},
		})
	})
	await page.route('**/api/level/vote', (route) => {
		expect(route.request().postDataJSON()).toEqual({ hash: 'medal-fixture-level', value: 2 })
		value = 2
		return route.fulfill({ status: 204 })
	})
	const favouriteMethods: string[] = []
	await page.route('**/api/favourite/medal-fixture-level', (route) => {
		favouriteMethods.push(route.request().method())
		return route.fulfill({ status: 204 })
	})
	const ratings = page.getByRole('region', { name: 'Player Ratings', exact: true })
	const positive = ratings.getByRole('button', { name: /^\+\+/ })
	await openHydrated(page, '/level/medal-fixture-level')
	await refreshViewer(page)
	await expect(ratings.getByText('You must set a time to vote', { exact: false })).toBeVisible()
	await expect(positive).toHaveCount(0)
	user = { id: 43, steamId: '76561198000000043', steamName: 'Fixture Voter With PB' }
	record = {
		id: 345,
		medal: 1,
		time: 35.1,
		dateCreated: '2026-10-02T00:00:00Z',
		levelId: 119,
		userId: user.id,
		user,
		userPointContributions: { nodes: [] },
	}
	await refreshViewer(page)
	await positive.click()
	await expect(positive).toHaveAttribute('aria-pressed', 'true')
	expect(value).toBe(2)
	await page.getByRole('button', { name: 'Add Fixture hydration level to favourites' }).click()
	await page
		.getByRole('button', { name: 'Remove Fixture hydration level from favourites' })
		.click()
	await expect.poll(() => favouriteMethods).toEqual(['PUT', 'DELETE'])
})
