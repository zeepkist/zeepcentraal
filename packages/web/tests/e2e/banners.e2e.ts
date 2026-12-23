import { expect } from '@playwright/test'

import { test } from '../support/browser'

test('GTR notices follow the player and sticky banners shrink together', async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'))
	let latest = '1.10.1'
	await page.route(
		(url) => url.hostname === 'graphql.zeepki.st' || url.pathname === '/graphql',
		async (route) => {
			const body = route.request().postDataJSON()
			if (!body?.query?.includes('ZC_GtrUpdate')) return route.continue()
			const modVersion = body.variables.userId === 3 ? '1.9.3' : '1.10.0'
			await route.fulfill({
				json: {
					data: {
						versions: { nodes: [{ minimum: '1.9.4', latest }] },
						records: { nodes: [{ modVersion }] },
					},
				},
			})
		},
	)
	await page.goto('/wiki/setup-modkist', { waitUntil: 'domcontentloaded' })
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
	const unsoaped = page.locator('[data-banner-id]').filter({ hasText: 'Zeepkist Unsoaped' })
	await expect(unsoaped).toBeVisible()
	await page.addStyleTag({ content: 'main { min-height: 300vh !important }' })
	const viewer = (id: number | null) =>
		page.evaluate((id) => {
			const root = document.querySelector('#__nuxt') as Element & {
				__vue_app__: {
					config: {
						globalProperties: {
							$pinia: { _s: Map<string, { setUser: (value: unknown) => void }> }
						}
					}
				}
			}
			root.__vue_app__.config.globalProperties.$pinia._s
				.get('session')
				?.setUser(
					id ? { id, steamId: '76561198000000001', steamName: 'Viewer fixture' } : null,
				)
		}, id)
	const setup = page.getByRole('link', { name: 'Update with Modkist' })
	await viewer(1)
	await expect(setup).toHaveAttribute('href', '/wiki/setup-modkist')
	await expect(page.getByRole('status').filter({ has: setup })).toHaveText(
		'GTR 1.10.1 is now available. You are on 1.10.0. Update with Modkist',
	)
	await page.evaluate(() => window.scrollTo(0, 500))
	await expect(setup).not.toBeInViewport()
	await expect(unsoaped).toBeInViewport()
	await page.evaluate(() => window.scrollTo(0, 0))
	await expect(setup).toBeInViewport()
	await page.getByRole('status').filter({ has: setup }).getByRole('button').click()
	await expect(setup).toHaveCount(0)
	await viewer(2)
	await expect(setup).toBeVisible()
	await viewer(1)
	await expect(setup).toHaveCount(0)
	await viewer(null)
	latest = '2.2.0'
	await viewer(1)
	await expect(setup).toBeVisible()
	await expect(page.getByRole('status').filter({ has: setup })).toContainText(latest)
	await viewer(3)
	const error = page.getByRole('alert').filter({ has: setup })
	await expect(error).toBeVisible()
	await expect(error).toHaveText(
		'Your last record used GTR 1.9.3. Update to GTR 1.9.4 or newer to submit records. Update with Modkist',
	)
	await expect(error.getByRole('button')).toHaveCount(0)
	const height = async (element: typeof error) => element.evaluate((el) => el.clientHeight)
	const full = await height(unsoaped)
	const large = await height(error)
	await page.evaluate(() => window.scrollTo(0, 500))
	await expect.poll(() => height(unsoaped)).toBeLessThan(full * 0.6)
	await expect.poll(() => height(error)).toBeLessThan(large * 0.75)
	await expect(error).toBeInViewport()
	await expect(unsoaped).toBeInViewport()
	await expect
		.poll(async () => {
			const top = await unsoaped.evaluate((el) => el.getBoundingClientRect().top)
			const bottom = await error.evaluate((el) => el.getBoundingClientRect().bottom)
			return Math.abs(top - bottom)
		})
		.toBeLessThan(1)
	await page.evaluate(() => window.scrollTo(0, 0))
	await expect.poll(() => height(unsoaped)).toBe(full)
	await expect.poll(() => height(error)).toBe(large)
	await viewer(null)
	await expect(setup).toHaveCount(0)
})
