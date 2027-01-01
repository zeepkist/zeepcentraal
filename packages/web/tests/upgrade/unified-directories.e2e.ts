import { expect, type Page } from '@playwright/test'

import { webAuthChannel } from '../../app/utils/authCoordination'
import { test } from '../support/browser'

async function openHydrated(page: Page, path: string) {
	await page.goto(path, { waitUntil: 'commit' })
	await page.waitForFunction(() => {
		const root = document.getElementById('__nuxt') as HTMLElement & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
}

test('Workshop cards show their thumbnail date, file size, and level count in both lists', async ({
	page,
}) => {
	for (const url of ['/workshop', '/level/fixture-hydration-level']) {
		await openHydrated(page, url)
		const card = page.locator('[data-workshop-id="3809417598"]')
		await expect(card.getByRole('link', { name: 'Fixture Workshop Pack' })).toBeVisible()
		await expect(card.locator('time')).toHaveAttribute('datetime', '2026-10-01')
		await expect(card.getByText(/^File size$/i)).toBeVisible()
		await expect(card.getByText('4', { exact: true })).toBeVisible()
		await expect(card.getByText('Updated', { exact: true })).toHaveCount(0)
	}
})

test('Lobby navigation shares the active underline and room cover renders on the server', async ({
	page,
	request,
}) => {
	const room = await request.get('/lobby/4242')
	expect(room.status()).toBe(200)
	const main = (await room.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0]
	expect(main).toContain('Showcase fixture lobby')
	expect(main).toContain('lobby-level-cover.png')
	expect(main).not.toContain('workshop-cover.png')

	await openHydrated(page, '/lobby')
	const nav = page.getByRole('navigation', { name: 'Lobby navigation' })
	await expect(nav.getByRole('link', { name: 'Live Lobbies' })).toHaveAttribute(
		'aria-current',
		'page',
	)
	await nav.getByRole('link', { name: 'Lobby History' }).click()
	await expect(page).toHaveURL('/lobby/history')
	await expect(nav.getByRole('link', { name: 'Lobby History' })).toHaveAttribute(
		'aria-current',
		'page',
	)
	await nav.getByRole('link', { name: 'Statistics' }).click()
	await expect(page).toHaveURL('/lobby/stats')
	await expect(nav.getByRole('link', { name: 'Statistics' })).toHaveCSS(
		'border-bottom-width',
		'2px',
	)
})

test('Lobby played levels fit four cards per row on wide screens', async ({ page }) => {
	await page.setViewportSize({ width: 1400, height: 900 })
	await openHydrated(page, '/lobby/4242')
	const cards = page.getByRole('region', { name: 'Levels played' }).locator('article')
	await expect(cards).toHaveCount(4)
	const columns = () =>
		cards
			.first()
			.evaluate(
				(card) =>
					getComputedStyle(card.parentElement as HTMLElement).gridTemplateColumns.split(
						' ',
					).length,
			)
	await expect.poll(columns).toBe(4)
	await page.setViewportSize({ width: 390, height: 844 })
	await expect.poll(columns).toBe(1)
})

test('Record tables show medals inside Time and show both score percentages', async ({ page }) => {
	await page.route('**/api/session', (route) =>
		route.fulfill({
			json: {
				user: { id: 1, steamId: '76561198000000000', steamName: 'Fixture author' },
				isAdmin: false,
				refreshAt: null,
			},
		}),
	)
	await openHydrated(page, '/records')
	const row = page.getByRole('row').filter({ hasText: 'Score fixture track' })
	for (const [value, amount, share] of [
		['75%', '75.0037 points', '75.0037% of 100 level points'],
		['40%', '30.003730111 ranked points', '40.003% of 75.0037 points'],
	] as const) {
		const percentage = row.getByText(value, { exact: true })
		await expect(percentage).toBeVisible()
		await expect(percentage).toHaveCSS('text-align', 'right')
		const column = await percentage.evaluate((element) => element.closest('td')!.cellIndex)
		const header = page.getByRole('columnheader').nth(column)
		await expect(header).toHaveCSS('text-align', 'right')
		const label = header.getByRole('button', { name: /points/i })
		await expect(label).toHaveCSS('text-decoration-style', 'dotted')
		await expect(label.locator('svg')).toHaveCount(0)
		const size = await percentage.evaluate(
			(element) => getComputedStyle(element.previousElementSibling!).fontSize,
		)
		await expect(percentage).toHaveCSS('font-size', size)
		await percentage.hover()
		const tooltip = page.getByRole('tooltip')
		await expect(tooltip).toHaveCount(1)
		await expect(tooltip).toContainText(amount)
		await expect(tooltip).toContainText(share)
	}
	const columns = await page.getByRole('table').getByRole('columnheader').allTextContents()
	expect(columns).not.toContain('Medal')
	expect(columns).toContain('Time')
	await expect(row.getByRole('cell').nth(columns.indexOf('Time')).getByRole('img')).toBeVisible()
	expect((await row.boundingBox())!.height).toBe(52)
	await page.mouse.move(0, 0)
	await expect(page.getByRole('tooltip')).toHaveCount(0)
	const date = row.locator('time')
	const formatted = await date.evaluate((element) => {
		const value = new Date(element.dateTime)
		return `${value.toLocaleDateString('en-GB', { dateStyle: 'medium' })} at ${value.toLocaleTimeString('en-GB', { timeStyle: 'short' })}`
	})
	await date.hover()
	await expect(page.getByRole('tooltip')).toHaveText(formatted)
	const tab = page.getByRole('tab', { name: 'Personal bests', exact: true })
	await tab.click()
	await expect(page).toHaveURL(/view=personal-bests/)
	await expect(tab).toHaveAttribute('aria-selected', 'true')
	await expect(tab).toHaveCSS('border-bottom-width', '2px')

	await page.evaluate((name) => {
		const channel = new BroadcastChannel(name)
		channel.postMessage('updated')
		channel.close()
	}, webAuthChannel)
	await page.locator('main a[href="/records/me"]').click()
	await expect(page).toHaveURL('/records/me')
	await expect(row.getByText('75%', { exact: true })).toBeVisible()
	await expect(row.getByText('40%', { exact: true })).toBeVisible()
})

for (const url of [
	'/developer',
	'/developer/graphql',
	'/wiki',
	'/wiki/getting-started',
	'/cosmetics',
	'/cosmetics/1',
	'/mods/zeepkist-gtr',
	'/playlist',
	'/levels',
	'/workshop',
]) {
	test(`${url} fits the viewport in both themes`, async ({ page }) => {
		await openHydrated(page, url)
		await expect(
			page.getByRole('main').getByRole('heading', { level: 1 }).first(),
		).toBeVisible()
		if (url.startsWith('/wiki') || url.startsWith('/developer/')) {
			await expect(page.locator('main section:has(> article) > header h1')).toBeVisible()
		}
		for (const theme of ['light', 'dark']) {
			await page.evaluate((theme) => {
				document.documentElement.classList.toggle('dark', theme === 'dark')
				document.documentElement.classList.toggle('light', theme === 'light')
			}, theme)
			await expect
				.poll(() =>
					page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
				)
				.toBe(true)
		}
	})
}
