import { expect, type Page } from '@playwright/test'

import { MEDALS } from '../../app/utils/medals'
import { test } from '../support/browser'

test.setTimeout(90_000)

for (const path of ['/adventure', '/adventure/a']) {
	test(`Adventure level times show earned medals after PB and WR times on ${path}`, async ({
		page,
	}) => {
		await page.goto(path, { waitUntil: 'domcontentloaded' })
		await waitForHydration(page)
		await page.getByRole('button', { name: 'Show level times for Fixture Racer One' }).click()
		const details = page.getByTestId('adventure-player-levels')
		const rows = details.locator('tr[data-adventure-level]')
		await expect(rows).toHaveCount(path === '/adventure' ? 4 : 2)
		for (const [id, pb, wr] of [
			[9201, 'Bronze', 'Apex'],
			[9202, 'Silver', 'Expert'],
		] as const) {
			const row = details.locator(`tr[data-adventure-level="${id}"]`)
			await expect(row.getByRole('cell')).toHaveCount(3)
			const best = row.getByRole('cell').nth(1)
			const timeValue = best.getByText('00:55.123', { exact: true })
			const gap = best.getByText('+20.123')
			await expect(timeValue).toHaveText('00:55.123')
			await expect(gap).toContainText('+20.123')
			for (const target of [timeValue, gap]) {
				await target.hover()
				const tooltip = page.getByRole('tooltip')
				await expect(tooltip).toHaveCount(1)
				await expect(tooltip).toContainText('00:55.123456')
				await expect(tooltip).toContainText('+20.123456')
			}
			await page.mouse.move(0, 0)
			await expect(page.getByRole('tooltip')).toHaveCount(0)
			await expect(timeValue).toHaveCSS('text-align', 'right')
			await expect(gap).toHaveCSS('text-align', 'right')
			const timeBox = await timeValue.boundingBox()
			const gapBox = await gap.boundingBox()
			expect(gapBox!.y).toBeGreaterThan(timeBox!.y)
			const size = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize)
			expect(await gap.evaluate(size)).toBe(await timeValue.evaluate(size))
			for (const [index, medal] of [
				[1, pb],
				[2, wr],
			] as const) {
				const cell = row.getByRole('cell').nth(index)
				const image = cell.getByRole('img', { name: medal, exact: true })
				await expect(image).toBeVisible()
				const icon = await image.boundingBox()
				const time = await cell.locator('[data-record-time]').boundingBox()
				expect(icon!.x - time!.x - time!.width).toBeCloseTo(8, 0)
			}
			const height = await row.evaluate((element) => element.getBoundingClientRect().height)
			expect(height).toBeLessThanOrEqual(37)
			await row.locator('img').evaluateAll((images) => {
				for (const image of images) image.style.display = 'none'
			})
			expect(await row.evaluate((element) => element.getBoundingClientRect().height)).toBe(
				height,
			)
		}
		if (path === '/adventure') {
			const completed = details.locator('tr[data-adventure-level="9203"]')
			await expect(completed.getByRole('img', { name: 'Gold', exact: true })).toBeVisible()
			await expect(completed.getByRole('img', { name: 'Author', exact: true })).toBeVisible()
			const missing = details
				.locator('tr[data-adventure-level="9204"]')
				.getByRole('cell')
				.nth(1)
			await expect(missing).toHaveText('Not completed')
			await expect(missing.locator('img')).toHaveCount(0)
		}
	})
}

async function waitForHydration(page: Page) {
	await page.waitForFunction(
		() => {
			const root = document.querySelector('#__nuxt') as Element & {
				__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
			}
			return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
		},
		undefined,
		{ timeout: 60_000 },
	)
}

test('profile shows exclusive medal distribution with artwork and donut', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await page.goto('/user/76561198000000888', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	const distribution = page.locator('section[aria-labelledby="profile-medals"]')
	await distribution.scrollIntoViewIfNeeded()
	await expect(distribution.getByRole('heading', { name: 'Medal distribution' })).toBeVisible()
	await expect(distribution.locator('li')).toHaveCount(7)
	await expect(distribution.locator('li').filter({ hasText: 'Apex' })).toContainText('1')
	await expect(distribution.locator('li').filter({ hasText: 'Expert' })).toContainText('2')
	await expect(distribution.locator('img')).toHaveCount(6)
	await expect(distribution.locator('svg path').first()).toBeVisible()
	const medalColors = MEDALS.map(
		({ color }) =>
			`rgb(${[1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16)).join(', ')})`,
	)
	const segmentColors = await distribution
		.locator('svg path')
		.evaluateAll((paths) => paths.map((path) => getComputedStyle(path).fill))
	expect(segmentColors).toEqual(expect.arrayContaining(medalColors))
	const legendColors = await distribution
		.locator('li > span:first-child > span')
		.evaluateAll((dots) => dots.slice(0, 6).map((dot) => getComputedStyle(dot).backgroundColor))
	expect(legendColors).toEqual(medalColors)
	if (test.info().project.name === 'chromium')
		await distribution.screenshot({ path: test.info().outputPath('medal-distribution.png') })
})

test('user leaderboard displays six medal counts and supports medal sorting', async ({ page }) => {
	await page.goto('/users?q=Medal%20fixture', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	const row = page.getByRole('row').filter({ hasText: 'Medal fixture' })
	await expect(row).toBeVisible()
	await expect(page.getByRole('columnheader').getByRole('img')).toHaveCount(6)
	const iconSizes = await page
		.getByRole('columnheader')
		.getByRole('img')
		.evaluateAll((images) =>
			images.map((image) => ({
				height: image.getBoundingClientRect().height,
				rowHeight: image.closest('tr')?.getBoundingClientRect().height ?? 0,
			})),
		)
	expect(iconSizes.every(({ height, rowHeight }) => height === 32 && height < rowHeight)).toBe(
		true,
	)
	const header = page.getByRole('columnheader').first().locator('..')
	const headerHeight = await header.evaluate((element) => element.getBoundingClientRect().height)
	await header.locator('img').evaluateAll((images) => {
		for (const image of images) image.style.display = 'none'
	})
	expect(await header.evaluate((element) => element.getBoundingClientRect().height)).toBe(
		headerHeight,
	)
	await header.locator('img').evaluateAll((images) => {
		for (const image of images) image.style.removeProperty('display')
	})
	await expect(row.getByRole('cell')).toHaveCount(11)
	await expect(row.getByRole('cell').nth(5)).toHaveText('1')
	await page.getByRole('combobox', { name: 'Leaderboard order' }).click()
	await page.getByRole('option', { name: 'Apex', exact: true }).click()
	const query = page.waitForRequest((request) => {
		if (request.method() !== 'POST') return false
		try {
			const body = request.postDataJSON()
			return (
				body.query?.includes('ZC_Users') &&
				body.variables.orderBy?.[0] === 'MEDAL_APEX_DESC' &&
				body.variables.orderBy?.[1] === 'PRIMARY_KEY_ASC'
			)
		} catch {
			return false
		}
	})
	await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
	await query
	await expect(page).toHaveURL(/sort=MEDAL_APEX_DESC/)
	if (test.info().project.name === 'chromium')
		await page
			.locator('table')
			.screenshot({ path: test.info().outputPath('medal-leaderboard.png') })
})

test('level shows calculated targets and one medal immediately after time', async ({ page }) => {
	await page.goto('/level/medal-fixture-level', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	await expect(page.getByText('0:38.251', { exact: true })).toBeVisible()
	await expect(page.getByText('0:36.433', { exact: true })).toBeVisible()
	await expect(
		page
			.getByRole('region', { name: 'World Record' })
			.getByRole('img', { name: 'Apex', exact: true }),
	).toBeVisible()
	await page.getByRole('tab', { name: 'Records', exact: true }).click()
	const table = page.getByRole('region', { name: 'Personal Bests' }).getByRole('table')
	await table.scrollIntoViewIfNeeded()
	await expect(table).toBeVisible({ timeout: 20_000 })
	const row = table.getByRole('row').filter({ hasText: 'Medal fixture' })
	await expect(row.getByRole('img', { name: 'Apex', exact: true })).toBeVisible()
	await expect(row.getByRole('img', { name: 'World Record', exact: true })).toHaveCount(0)
	const headers = await table.getByRole('columnheader').allTextContents()
	const timeIndex = headers.findIndex((header) => header.trim() === 'Time')
	expect(timeIndex).toBeGreaterThanOrEqual(0)
	expect(headers.map((header) => header.trim())).not.toContain('Medal')
	const timeCell = row.getByRole('cell').nth(timeIndex)
	await expect(timeCell.getByRole('img')).toHaveCount(1)
	const medalSize = await timeCell.getByRole('img').evaluate((image) => ({
		height: image.getBoundingClientRect().height,
		rowHeight: image.closest('tr')?.getBoundingClientRect().height ?? 0,
	}))
	expect(medalSize.height).toBe(32)
	expect(medalSize.height).toBeLessThan(medalSize.rowHeight)
	const rowHeight = await row.evaluate((element) => element.getBoundingClientRect().height)
	expect(rowHeight).toBe(52)
	const badge = timeCell.locator('img')
	await badge.evaluate((element) => {
		element.style.display = 'none'
	})
	expect(await row.evaluate((element) => element.getBoundingClientRect().height)).toBe(rowHeight)
	await badge.evaluate((element) => {
		element.style.removeProperty('display')
	})
	const time = await timeCell.locator('[data-record-time]').boundingBox()
	const title = await table
		.getByRole('columnheader', { name: 'Time' })
		.locator('span')
		.boundingBox()
	expect(title!.x + title!.width).toBeCloseTo(time!.x + time!.width, 0)
	expect((await badge.boundingBox())!.x).toBeGreaterThan(time!.x + time!.width)
	if (test.info().project.name === 'chromium')
		await table.screenshot({ path: test.info().outputPath('record-medal.png') })
})

test('level cards show each earned WR medal beside both text lines', async ({ page }) => {
	await page.goto('/levels?q=Medal%20card%20fixture', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	for (const name of ['Apex', 'Expert', 'Author', 'Gold', 'Silver', 'Bronze']) {
		const card = page.locator('article').filter({ hasText: `Medal card fixture ${name}` })
		await card.scrollIntoViewIfNeeded()
		const icon = card.getByRole('img', { name, exact: true })
		await expect(icon).toBeVisible()
		const iconBox = await icon.boundingBox()
		const labelBox = await card.getByText('WR', { exact: true }).boundingBox()
		const authorBox = await card
			.getByText('by Medal card holder', { exact: true })
			.boundingBox()
		expect(iconBox).not.toBeNull()
		expect(labelBox).not.toBeNull()
		expect(authorBox).not.toBeNull()
		if (!iconBox || !labelBox || !authorBox) throw new Error('Missing WR card layout')
		expect(iconBox.height).toBe(32)
		expect(iconBox.x + iconBox.width).toBeLessThanOrEqual(labelBox.x)
		expect(iconBox.y).toBeLessThanOrEqual(labelBox.y + 1)
		expect(iconBox.y + iconBox.height).toBeGreaterThanOrEqual(
			authorBox.y + authorBox.height - 1,
		)
	}
})

test('WR header shows earned tier including Expert and Apex', async ({ page }) => {
	test.setTimeout(180_000)
	for (const medal of MEDALS) {
		await page.goto(`/level/medal-fixture-level-${medal.key}`, {
			waitUntil: 'domcontentloaded',
		})
		await waitForHydration(page)
		const icon = page
			.locator('.level-hero')
			.getByRole('img', { name: new RegExp(`^${medal.key}$`, 'i') })
		await expect(icon).toBeVisible()
		await expect(icon).toHaveAttribute('src', medal.src)
	}
	await page.goto('/level/medal-fixture-level-none', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	await expect(page.locator('.level-hero img[src^="/assets/medals/"][width="44"]')).toHaveCount(0)
})

test('profile result tables preserve medals across valuable and latest sorts', async ({ page }) => {
	await page.goto('/user/76561198000000888', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	await page.getByRole('tab', { name: 'Records', exact: true }).click()
	for (const [id, medal] of [
		['profile-world-records', 'Apex'],
		['profile-personal-bests', 'Expert'],
		['profile-recent', 'Bronze'],
	]) {
		const section = page.locator(`section[aria-labelledby="${id}"]`)
		await section.scrollIntoViewIfNeeded()
		await expect(section.getByRole('img', { name: medal, exact: true })).toBeVisible()
		if (id === 'profile-recent') continue
		await section.getByRole('combobox', { name: 'Sort by', exact: true }).click()
		await page.getByRole('option', { name: 'Latest', exact: true }).click()
		await expect(section.getByRole('img', { name: medal, exact: true })).toBeVisible()
	}
})

test('profile medal filters match exact tiers and reset only their own cursor', async ({
	page,
}) => {
	await page.goto('/user/76561198000000888?wrMedal=invalid', { waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	await page.getByRole('tab', { name: 'Records', exact: true }).click()
	const wr = page.locator('section[aria-labelledby="profile-world-records"]')
	const pb = page.locator('section[aria-labelledby="profile-personal-bests"]')
	const recent = page.locator('section[aria-labelledby="profile-recent"]')
	const wrMedal = wr.getByRole('combobox', { name: 'Medal', exact: true })
	const pbMedal = pb.getByRole('combobox', { name: 'Medal', exact: true })
	const recentMedal = recent.getByRole('combobox', { name: 'Medal', exact: true })
	const wrSort = wr.getByRole('combobox', { name: 'Sort by', exact: true })
	const pbSort = pb.getByRole('combobox', { name: 'Sort by', exact: true })
	const rows = pb.locator('tbody tr')
	async function select(control: typeof pbMedal, option: string) {
		await control.click()
		await page.getByRole('option', { name: option, exact: true }).click()
	}
	await expect(wrMedal).toHaveText('All medals')
	await expect(recentMedal).toHaveText('All medals')
	for (const control of [wrMedal, pbMedal, recentMedal]) {
		await expect(control.locator('svg.tabler-icon-award')).toBeVisible()
	}
	await expect(recent.getByRole('combobox', { name: 'Sort by', exact: true })).toHaveCount(0)
	for (const section of [wr, pb]) {
		const sort = section.getByRole('combobox', { name: 'Sort by', exact: true })
		const medal = section.getByRole('combobox', { name: 'Medal', exact: true })
		await medal.scrollIntoViewIfNeeded()
		const sortBox = await sort.boundingBox()
		const medalBox = await medal.boundingBox()
		if (!sortBox || !medalBox) throw new Error('Missing profile record controls')
		if (test.info().project.name === 'mobile') expect(medalBox.y).toBeGreaterThan(sortBox.y)
		else expect(medalBox.y).toBeCloseTo(sortBox.y, 0)
	}

	await select(wrMedal, 'Apex Medal')
	await select(pbSort, 'Latest')
	for (const tier of ['Apex', 'Expert', 'Author', 'Gold', 'Silver', 'Bronze']) {
		await select(pbMedal, `${tier} Medal`)
		await expect(rows).toHaveCount(tier === 'Bronze' ? 25 : 1)
		await expect(pb.getByRole('img', { name: tier, exact: true }).first()).toBeVisible()
	}
	await pb.getByRole('button', { name: 'Next', exact: true }).click()
	await expect(page).toHaveURL(/pbAfter=24/)
	await expect(rows).toHaveCount(2)
	await select(wrSort, 'Most valuable levels')
	await expect(page).toHaveURL(/pbAfter=24/)
	await expect(rows).toHaveCount(2)
	await select(pbMedal, 'No Medal')
	await expect(page).not.toHaveURL(/pbAfter=/)
	await expect(rows).toHaveCount(1)
	await expect(rows.locator('img[src*="/assets/medals/"]')).toHaveCount(0)
	await expect(wrMedal).toHaveText('Apex Medal')

	await page.goBack()
	await expect(rows).toHaveCount(2)
	await page.reload({ waitUntil: 'domcontentloaded' })
	await waitForHydration(page)
	await page.getByRole('tab', { name: 'Records', exact: true }).click()
	await pbMedal.scrollIntoViewIfNeeded()
	await expect(pbSort).toHaveText('Latest')
	await expect(pbMedal).toHaveText('Bronze Medal')
	await expect(rows).toHaveCount(2)
	await select(pbSort, 'Most valuable levels')
	await expect(rows).toHaveCount(25)
	await select(pbSort, 'Most valuable personal bests')
	await expect(pb.getByRole('img', { name: 'Bronze', exact: true })).toHaveCount(25)
	await select(pbMedal, 'All medals')
	await expect(page).not.toHaveURL(/pbMedal=/)
	await select(wrSort, 'Latest')
	await select(wrMedal, 'No Medal')
	await expect(wr.locator('tbody tr')).toHaveCount(0)
	await expect(wr.getByText('No results found', { exact: true })).toBeVisible()

	const recentRows = recent.locator('tbody tr')
	await select(recentMedal, 'Gold Medal')
	await expect(recentRows.getByRole('img', { name: 'Gold', exact: true })).toHaveCount(25)
	await recent.getByRole('button', { name: 'Next', exact: true }).click()
	await expect(page).toHaveURL(/recentAfter=24/)
	await expect(recentRows).toHaveCount(2)
	await select(recentMedal, 'Bronze Medal')
	await expect(page).not.toHaveURL(/recentAfter=/)
	await expect(page).toHaveURL(/recentMedal=bronze/)
	await expect(recentRows).toHaveCount(1)
	await expect(recentRows.getByRole('img', { name: 'Bronze', exact: true })).toBeVisible()
	await expect(wrMedal).toHaveText('No Medal')
	await expect(pbMedal).toHaveText('All medals')
	await select(recentMedal, 'No Medal')
	await expect(recentRows).toHaveCount(1)
	await expect(recentRows.locator('img[src*="/assets/medals/"]')).toHaveCount(0)
	await select(recentMedal, 'All medals')
	await expect(page).not.toHaveURL(/recentMedal=/)
	await expect(recentRows).toHaveCount(25)
})

for (const path of [
	'/totd/2026-11-11',
	'/totw/2026-w01',
	'/totm/2026-01',
	'/super-league/season-777/round-1/level-777',
]) {
	test(`${path} shows earned medals after time`, async ({ page }) => {
		await page.goto(path, { waitUntil: 'domcontentloaded' })
		await waitForHydration(page)
		const table = page.locator('table').first()
		await table.scrollIntoViewIfNeeded()
		const headers = await table.getByRole('columnheader').allTextContents()
		const timeIndex = headers.findIndex((header) => header.trim() === 'Time')
		expect(timeIndex).toBeGreaterThanOrEqual(0)
		expect(headers.map((header) => header.trim())).not.toContain('Medal')
		for (const [index, medal] of ['Apex', 'Expert', 'Bronze'].entries()) {
			const row = table.locator('tbody tr').nth(index)
			const cell = row.getByRole('cell').nth(timeIndex)
			const image = cell.getByRole('img', { name: medal, exact: true })
			await expect(image).toBeVisible()
			const icon = await image.boundingBox()
			const time = await cell.locator('[data-record-time]').boundingBox()
			const title = await table
				.getByRole('columnheader')
				.nth(timeIndex)
				.locator('span')
				.boundingBox()
			expect(title!.x + title!.width).toBeCloseTo(time!.x + time!.width, 0)
			expect(icon!.width).toBe(32)
			expect(icon!.x - time!.x - time!.width).toBeCloseTo(8, 0)
			const mobileTrack = test.info().project.name === 'mobile' && path.startsWith('/tot')
			// The final row has no following row to share a collapsed border with.
			const last = await row.evaluate((element) => element.matches(':last-child'))
			expect((await row.boundingBox())!.height).toBe(
				(mobileTrack ? 41 : 45) - (last ? 0.5 : 0),
			)
		}
	})
}
