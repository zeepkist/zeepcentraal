import { expect, type Page } from '@playwright/test'

import { test } from '../support/browser'

const imageUrl = '/android-chrome-512x512.png'

const levelCard = {
	id: 101,
	xxHash: 'transition-level',
	adventure: false,
	dateCreated: '2026-01-01T00:00:00.000Z',
	levelItems: {
		nodes: [
			{
				name: 'Transition Preview Level',
				imageUrl,
				validationTimeAuthor: 42,
				validationTimeGold: 45,
				validationTimeSilver: 50,
				validationTimeBronze: 60,
				author: { steamId: '76561198000000001', steamName: 'Preview Player' },
			},
		],
	},
	levelPoints: { points: 1234, rating: 0.9 },
	records: { totalCount: 12 },
	personalBestGlobals: { totalCount: 8 },
	votes: { totalCount: 10 },
	worldRecordGlobal: {
		record: { id: 501, medal: 3, time: 39.5 },
		user: { steamId: '76561198000000002', steamName: 'Fast Player' },
	},
}

const levelDetail = {
	...levelCard,
	publiclyVisible: true,
	levelItems: {
		nodes: [
			{
				...levelCard.levelItems.nodes[0],
				name: 'Canonical Transition Level',
				authorId: 4,
				workshopId: '123',
				author: {
					id: 4,
					steamId: '76561198000000001',
					steamName: 'Preview Player',
				},
			},
		],
	},
	levelPoints: levelCard.levelPoints,
	votes: { totalCount: 10, groupedAggregates: [] },
	favourites: { totalCount: 2 },
	trackTournaments: { nodes: [] },
	worldRecordGlobal: {
		record: {
			id: 501,
			time: 39.5,
			dateCreated: '2026-01-02T00:00:00.000Z',
			levelId: 101,
			userId: 5,
			recordStatistic: { distance: 500 },
		},
		user: { id: 5, steamId: '76561198000000002', steamName: 'Fast Player' },
	},
}

async function mockLevelGraphql(page: Page, detailDelay = 1_200, levelsReady?: Promise<void>) {
	await page.route(
		(url) =>
			url.hostname === 'graphql.zeepki.st' ||
			(url.hostname === '127.0.0.1' && url.pathname === '/graphql'),
		async (route) => {
			const query = String(route.request().postDataJSON()?.query ?? '')
			let data: object
			if (query.includes('query ZC_LevelDetail')) {
				await new Promise((resolve) => setTimeout(resolve, detailDelay))
				data = { levelByXxHash: levelDetail }
			} else if (query.includes('query ZC_Levels')) {
				await levelsReady
				data = {
					levels: {
						edges: [{ cursor: 'level-101', node: levelCard }],
						pageInfo: {
							startCursor: 'level-101',
							endCursor: 'level-101',
							hasNextPage: false,
							hasPreviousPage: false,
						},
						totalCount: 1,
					},
				}
			} else {
				data = {}
			}
			await route.fulfill({
				contentType: 'application/json',
				headers: {
					'access-control-allow-credentials': 'true',
					'access-control-allow-origin': 'http://127.0.0.1:4173',
				},
				body: JSON.stringify({ data }),
			})
		},
	)
}

async function openLevelsFromShell(page: Page) {
	await page.goto('/wiki')
	await page.waitForFunction(() => {
		const root = document.querySelector('#__nuxt') as Element & {
			__vue_app__?: { config: { globalProperties: { $nuxt?: { isHydrating: boolean } } } }
		}
		return root?.__vue_app__?.config.globalProperties.$nuxt?.isHydrating === false
	})
	await page.locator('a[href="/levels"]:visible').first().click()
	await expect(page).toHaveURL('/levels')
	await expect(page.getByRole('heading', { name: 'Transition Preview Level' })).toBeVisible()
}

test('level media and World Record morph forward, preview immediately, and return to exact source', async ({
	page,
	browserName,
}) => {
	test.skip(browserName !== 'chromium', 'View Transition API needs Chromium')
	await page.addInitScript(() => {
		const original = document.startViewTransition?.bind(document)
		const state = window as typeof window & {
			__sharedTransitionSnapshots: string[][]
			__sharedTransitionTypes: string[][]
			__thumbnailMasks: Array<{ direction: string; corners: number[]; overflow: string }>
		}
		state.__sharedTransitionSnapshots = []
		state.__sharedTransitionTypes = []
		state.__thumbnailMasks = []
		if (!original) return
		document.startViewTransition = ((...args: Parameters<typeof original>) => {
			state.__sharedTransitionSnapshots.push(
				[...document.querySelectorAll<HTMLElement>('[data-shared-transition-source]')]
					.map((element) => getComputedStyle(element).viewTransitionName)
					.filter((name) => name !== 'none'),
			)
			const transition = original(...args)
			void transition.ready.then(() => {
				state.__sharedTransitionTypes.push([...transition.types])
				const direction = [...transition.types].find((type) => type.startsWith('detail-'))
				if (!direction) return
				const mask = getComputedStyle(
					document.documentElement,
					'::view-transition-image-pair(shared-media)',
				)
				state.__thumbnailMasks.push({
					direction,
					corners: [
						mask.borderTopLeftRadius,
						mask.borderTopRightRadius,
						mask.borderBottomLeftRadius,
					].map(Number.parseFloat),
					overflow: mask.overflow,
				})
			})
			return transition
		}) as typeof document.startViewTransition
	})
	await mockLevelGraphql(page)
	await openLevelsFromShell(page)
	await expect(page.getByRole('link', { name: /World Record.*Fast Player/ })).toHaveAttribute(
		'href',
		'/record/501',
	)

	await page.getByRole('heading', { name: 'Transition Preview Level' }).click()
	await expect(page).toHaveURL('/level/transition-level')
	await expect(page.locator('section[aria-busy="true"]')).toContainText(
		'Transition Preview Level',
	)
	await expect(page.locator('[data-shared-transition-target="media"]')).toHaveCSS(
		'view-transition-name',
		'shared-media',
	)
	const worldRecord = page.locator('[data-shared-transition-target="worldRecord"]')
	await expect(worldRecord).toHaveCSS('view-transition-name', 'shared-world-record')
	await expect(worldRecord.getByRole('link', { name: 'Fast Player' })).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Canonical Transition Level' })).toBeVisible()
	await expect(worldRecord.locator('a[href="/record/501"]')).toBeVisible()

	await page.goBack()
	await expect(page).toHaveURL('/levels')
	await expect(page.getByRole('heading', { name: 'Transition Preview Level' })).toBeVisible()

	await expect
		.poll(() => page.evaluate(() => Reflect.get(window, '__thumbnailMasks').length))
		.toBe(2)
	const state = await page.evaluate(() => {
		const value = window as typeof window & {
			__sharedTransitionSnapshots: string[][]
			__sharedTransitionTypes: string[][]
		}
		return {
			snapshots: value.__sharedTransitionSnapshots,
			types: value.__sharedTransitionTypes,
			masks: Reflect.get(window, '__thumbnailMasks') as Array<{
				direction: string
				corners: number[]
				overflow: string
			}>,
		}
	})
	expect(
		state.snapshots.some(
			(names) =>
				names.filter((name) => name === 'shared-media').length === 1 &&
				names.filter((name) => name === 'shared-world-record').length === 1,
		),
	).toBe(true)
	expect(state.types.some((types) => types.includes('detail-forward'))).toBe(true)
	expect(state.types.some((types) => types.includes('detail-back'))).toBe(true)
	for (const mask of state.masks) {
		expect(mask.overflow).toBe('hidden')
		expect(mask.corners[0] ?? 0).toBeGreaterThan(0)
		expect((mask.corners[1] ?? 0) + (mask.corners[2] ?? 0)).toBeGreaterThan(0)
	}
})

test('reduced motion navigates without shared activation', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' })
	await mockLevelGraphql(page, 0)
	await openLevelsFromShell(page)
	await page.getByRole('heading', { name: 'Transition Preview Level' }).click()
	await expect(page).toHaveURL('/level/transition-level')
	await expect(page.getByRole('heading', { name: 'Canonical Transition Level' })).toBeVisible()
	await expect(page.locator('[data-shared-transition-target="media"]')).toHaveCSS(
		'view-transition-name',
		'none',
	)
	await expect(page.locator('[data-shared-transition-target="worldRecord"]')).toHaveCSS(
		'view-transition-name',
		'none',
	)
})

test('level grid skeleton uses the loaded card grid and thumbnail proportions', async ({
	page,
}) => {
	const { promise, resolve } = Promise.withResolvers<void>()
	await mockLevelGraphql(page, 0, promise)
	const loaded = openLevelsFromShell(page)
	const placeholder = page.locator('main article[aria-hidden="true"]').first()
	let gridColumns: string | undefined
	let loadingRatio: number | undefined
	try {
		await expect(placeholder).toBeVisible()
		gridColumns =
			(await placeholder.evaluate(
				(card) =>
					card.parentElement && getComputedStyle(card.parentElement).gridTemplateColumns,
			)) ?? undefined
		const media = await placeholder.locator('div').first().boundingBox()
		loadingRatio = media ? media.width / media.height : undefined
	} finally {
		resolve()
		await loaded
	}
	const card = page.locator('main article', {
		has: page.getByRole('heading', { name: 'Transition Preview Level' }),
	})
	expect(
		await card.evaluate(
			(node) =>
				node.parentElement && getComputedStyle(node.parentElement).gridTemplateColumns,
		),
	).toBe(gridColumns)
	const media = await card.locator('[data-shared-transition-source="media"]').boundingBox()
	expect(loadingRatio).toBeCloseTo(2.15)
	expect(media ? media.width / media.height : undefined).toBeCloseTo(loadingRatio ?? 0)
})
