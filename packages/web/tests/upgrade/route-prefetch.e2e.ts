import { expect, type Page, type Request } from '@playwright/test'

import { test } from '../support/browser'

const isCurrentTournamentQuery = (request: Request) => {
	if (!request.url().endsWith('/graphql') || request.method() !== 'POST') return false
	const { query, variables } = request.postDataJSON()
	return query?.includes('query ZC_TrackTournament') && variables?.type === 2
}

async function waitForHydration(page: Page) {
	await page.waitForFunction(() => {
		const root = document.getElementById('__nuxt') as HTMLElement & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
}

test('hover warms the Time Attack index and standings before navigation', async ({ page }) => {
	const queries: string[] = []
	page.on('request', (request) => {
		if (isCurrentTournamentQuery(request)) queries.push(request.postDataJSON().query)
	})
	await page.goto('/levels')
	await waitForHydration(page)
	const link = page.locator('footer a[href="/totd"]').first()
	const standby = page.waitForResponse(
		(response) =>
			isCurrentTournamentQuery(response.request()) &&
			response.request().postDataJSON().query.includes('query ZC_TrackTournamentDetail('),
	)
	await link.hover()
	expect(await (await standby).finished()).toBeNull()
	expect(new URL(page.url()).pathname).toBe('/levels')
	await link.click()
	await expect(
		page.getByRole('main').getByRole('heading', { name: 'Fixture Track' }),
	).toBeVisible()
	expect(queries).toHaveLength(2)
})

test('fast navigation shows the tournament header skeleton while data is pending', async ({
	page,
}) => {
	let release = () => {}
	const pending = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route('**/graphql', async (route) => {
		if (isCurrentTournamentQuery(route.request())) await pending
		await route.continue()
	})
	await page.goto('/levels')
	await waitForHydration(page)
	try {
		await page.locator('footer a[href="/totd"]').first().click()
		await expect(page).toHaveURL(/\/totd$/)
		const status = page.getByRole('main').getByRole('status', { name: /loading/i })
		await expect(status.locator('[aria-hidden="true"]').first()).toBeVisible()
		await expect(status).toHaveText('')
	} finally {
		release()
	}
	await expect(
		page.getByRole('main').getByRole('heading', { name: 'Fixture Track' }),
	).toBeVisible()
})

test('profile navigation shows the header skeleton until the profile arrives', async ({ page }) => {
	let release = () => {}
	const pending = new Promise<void>((resolve) => {
		release = resolve
	})
	await page.route('**/graphql', async (route) => {
		if (!route.request().postDataJSON()?.query?.includes('query ZC_UserProfile(')) {
			await route.continue()
			return
		}
		await pending
		await route.fulfill({
			status: 200,
			headers: {
				'access-control-allow-origin': 'http://127.0.0.1:4173',
				'access-control-allow-credentials': 'true',
			},
			json: {
				data: {
					users: {
						nodes: [
							{
								id: 1,
								steamId: '76561198000000000',
								steamName: 'Profile fixture',
								dateCreated: '2026-01-01',
								records: { totalCount: 5 },
								levelItems: { totalCount: 1 },
								votes: { totalCount: 0, groupedAggregates: [] },
							},
						],
					},
				},
			},
		})
	})
	await page.goto('/totd')
	await waitForHydration(page)
	try {
		await page.locator('main a[href="/user/76561198000000000"]').first().click()
		await expect(page).toHaveURL(/\/user\/76561198000000000$/)
		const status = page.getByRole('main').getByRole('status', { name: /loading/i })
		await expect(status.getByText('Global Rank', { exact: false })).toBeVisible()
		await expect(status.getByText(/^Loading[.…]*$/i)).toHaveCount(0)
	} finally {
		release()
	}
	await expect(page.getByRole('heading', { name: 'Profile fixture' })).toBeVisible()
})
