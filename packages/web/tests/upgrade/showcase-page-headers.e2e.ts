import { expect, type Page } from '@playwright/test'

import { webAuthChannel } from '../../app/utils/authCoordination'
import { test } from '../support/browser'

async function expectShowcaseHeader(page: Page, title: string) {
	const heading = page.getByRole('heading', { level: 1, name: title, exact: true })
	await expect(heading).toBeVisible()
	const desktop = await page.evaluate(() => matchMedia('(min-width: 48rem)').matches)
	await expect(heading).toHaveCSS('font-size', desktop ? '36px' : '30px')
	await expect(heading).toHaveCSS('font-weight', '700')
	await expect(heading.locator('..').locator(':scope > p, :scope > nav')).toHaveCount(0)
	return heading.locator('xpath=ancestor::header[1]')
}

for (const [route, title] of [
	['/records', 'World records and personal bests'],
	['/users', 'Global Player Leaderboard'],
	['/lobby', 'Online lobbies'],
	['/levels', 'Levels'],
	['/workshop', 'Explore workshop items'],
	['/playlist', 'Build a Zeepkist playlist'],
	['/mods', 'Zeepkist Mods'],
	['/support', 'Support ZeepCentraal and Zeepkist'],
	['/settings', 'Account settings'],
	['/settings/discord', 'Discord'],
] as const) {
	test(`${route} shows the showcase title without a subtitle`, async ({ page }) => {
		await page.goto(route, { waitUntil: 'domcontentloaded' })
		const header = await expectShowcaseHeader(page, title)
		if (route === '/records') {
			await expect(
				header.getByRole('button', { name: /record notification sounds/i }),
			).toBeVisible()
		}
	})
}

test('signed-in records and admin pages show the showcase title', async ({ page }) => {
	await page.route('**/api/session', (route) =>
		route.fulfill({
			json: {
				user: { id: 42, steamId: '76561198000000042', steamName: 'Fixture Admin' },
				isAdmin: true,
				refreshAt: null,
			},
		}),
	)
	await page.route('**/api/admin/ghost-validation*', (route) =>
		route.fulfill({ json: { attempts: [] } }),
	)
	await page.route('**/api/admin/zsl', (route) =>
		route.fulfill({ json: { rounds: [], seasons: [], points: [] } }),
	)
	await page.goto('/records', { waitUntil: 'domcontentloaded' })
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt: { isHydrating: boolean } } } }
		}
		return root.__vue_app__?.config.globalProperties.$nuxt.isHydrating === false
	})
	await page.evaluate((name) => {
		const channel = new BroadcastChannel(name)
		channel.postMessage('updated')
		channel.close()
	}, webAuthChannel)
	await page.getByRole('link', { name: 'My records', exact: true }).click()
	await expect(page).toHaveURL('/records/me')
	const recordsHeader = await expectShowcaseHeader(page, 'Your records')
	await expect(
		recordsHeader.getByRole('button', { name: /record notification sounds/i }),
	).toBeVisible()

	for (const [path, title] of [
		['/admin/ghost-validation', 'Ghost Validation'],
		['/admin/zsl', 'ZSL Management'],
	] as const) {
		await page.evaluate(async (to) => {
			const root = document.querySelector('#__nuxt') as Element & {
				__vue_app__: {
					config: {
						globalProperties: { $router: { push(path: string): Promise<unknown> } }
					}
				}
			}
			await root.__vue_app__.config.globalProperties.$router.push(to)
		}, path)
		await expect(page).toHaveURL(path)
		await expectShowcaseHeader(page, title)
	}
})
