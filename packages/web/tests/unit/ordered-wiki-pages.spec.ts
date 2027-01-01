import { describe, expect, test } from 'vitest'

import {
	getOrderedWikiPages,
	getWikiPageNavigation,
	type WikiPageMetadata,
} from '../../app/utils/orderedWikiPages'

const folder = 'wiki/guides'
const page = (name: string, extra: Partial<WikiPageMetadata> = {}): WikiPageMetadata => ({
	stem: `${folder}/${name}`,
	path: `/${folder}/${name}`,
	title: `Title ${name}`,
	description: `Description ${name}`,
	navIcon: 'activity',
	...extra,
})

describe('ordered wiki pages', () => {
	test('orders direct pages, ignores the index, and uses optional card metadata', () => {
		const result = getOrderedWikiPages(
			[
				page('second', { navOrder: 2 }),
				page('index', { path: `/${folder}` }),
				page('other', { stem: 'wiki/guides-extra/nested/child' }),
				page('first', {
					navOrder: 0,
					navLabel: 'Custom label',
					navTagline: 'Custom tagline',
					navIcon: 'activity',
				}),
			],
			folder,
		)
		expect(result.complete).toBe(true)
		expect(result.pages).toEqual([
			{
				path: '/wiki/guides/first',
				title: 'Custom label',
				description: 'Custom tagline',
				icon: 'activity',
			},
			{
				path: '/wiki/guides/second',
				title: 'Title second',
				description: 'Description second',
				icon: 'activity',
			},
		])
	})

	test('orders direct subfolder indexes with direct pages and navigates between them', () => {
		const result = getOrderedWikiPages(
			[
				page('page-4', { navOrder: 4 }),
				page('page-3/index', { path: `/${folder}/page-3`, navOrder: 3 }),
				page('page-2', { navOrder: 2 }),
				page('index', { path: `/${folder}` }),
				page('page-3/child'),
				page('page-3/deeper/index'),
				page('page-3/deeper/child'),
			],
			folder,
		)
		expect(result.complete).toBe(true)
		expect(result.pages.map((item) => item.path)).toEqual([
			`/${folder}/page-2`,
			`/${folder}/page-3`,
			`/${folder}/page-4`,
		])
		expect(getWikiPageNavigation(result, `/${folder}/page-2`)).toEqual({
			previous: null,
			next: result.pages[1],
		})
		expect(getWikiPageNavigation(result, `/${folder}/page-3`)).toEqual({
			previous: result.pages[0],
			next: result.pages[2],
		})
		expect(getWikiPageNavigation(result, `/${folder}/page-4`)).toEqual({
			previous: result.pages[1],
			next: null,
		})
	})

	test('disables navigation when a direct subfolder index lacks an order or icon', () => {
		for (const metadata of [{ navOrder: undefined }, { navOrder: 2, navIcon: undefined }]) {
			const result = getOrderedWikiPages(
				[
					page('first', { navOrder: 1 }),
					page('nested/index', { path: `/${folder}/nested`, ...metadata }),
				],
				folder,
			)
			expect(result.pages.map((item) => item.path)).toEqual([`/${folder}/first`])
			expect(result.complete).toBe(false)
			expect(getWikiPageNavigation(result, `/${folder}/first`)).toBeUndefined()
			expect(getWikiPageNavigation(result, `/${folder}/nested`)).toBeUndefined()
		}
	})

	test('lists ordered pages but disables navigation when any direct page lacks a valid order', () => {
		for (const order of [undefined, null, Number.NaN]) {
			const result = getOrderedWikiPages(
				[
					page('last', { navOrder: 2 }),
					page('unordered', { navOrder: order }),
					page('first', { navOrder: 0 }),
				],
				folder,
			)
			expect(result.pages.map((item) => item.path)).toEqual([
				'/wiki/guides/first',
				'/wiki/guides/last',
			])
			expect(result.complete).toBe(false)
			expect(getWikiPageNavigation(result, '/wiki/guides/first')).toBeUndefined()
			expect(getWikiPageNavigation(result, '/wiki/guides/unordered')).toBeUndefined()
		}
	})

	test('returns an empty list when no direct page has an order', () => {
		const result = getOrderedWikiPages([page('first'), page('index')], folder)
		expect(result).toEqual({ pages: [], complete: false })
		expect(getWikiPageNavigation(result, '/wiki/guides/first')).toBeUndefined()
	})

	test('omits pages missing icons and disables navigation for an incomplete folder', () => {
		for (const icon of [undefined, null, '']) {
			const result = getOrderedWikiPages(
				[page('first', { navOrder: 1 }), page('second', { navOrder: 2, navIcon: icon })],
				folder,
			)
			expect(result.pages.map((item) => item.path)).toEqual(['/wiki/guides/first'])
			expect(result.complete).toBe(false)
			expect(getWikiPageNavigation(result, '/wiki/guides/first')).toBeUndefined()
		}
	})

	test('returns adjacent pages without wrapping and ignores unrelated paths', () => {
		const result = getOrderedWikiPages(
			[
				page('third', { navOrder: 3 }),
				page('first', { navOrder: 1 }),
				page('second', { navOrder: 2 }),
			],
			folder,
		)
		expect(getWikiPageNavigation(result, '/wiki/guides/first')).toEqual({
			previous: null,
			next: result.pages[1],
		})
		expect(getWikiPageNavigation(result, '/wiki/guides/second')).toEqual({
			previous: result.pages[0],
			next: result.pages[2],
		})
		expect(getWikiPageNavigation(result, '/wiki/guides/third')).toEqual({
			previous: result.pages[1],
			next: null,
		})
		expect(getWikiPageNavigation(result, '/wiki/guides')).toBeUndefined()
	})

	test('orders ties deterministically by path', () => {
		const pages = getOrderedWikiPages(
			[page('b', { navOrder: 1 }), page('a', { navOrder: 1 })],
			folder,
		)
		expect(pages.pages.map((item) => item.path)).toEqual(['/wiki/guides/a', '/wiki/guides/b'])
	})

	test('reports unknown icons instead of silently selecting a different one', () => {
		expect(() =>
			getOrderedWikiPages([page('first', { navOrder: 1, navIcon: 'not-an-icon' })], folder),
		).toThrow('Unknown wiki navigation icon "not-an-icon" in /wiki/guides/first')
	})
})
