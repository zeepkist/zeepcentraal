import { existsSync } from 'node:fs'

import { expect, test } from '@playwright/test'

const development = process.env.PLAYWRIGHT_HYDRATION_RUNTIME === 'development'
const hasStaticSitemap = !development && existsSync('.output/public/sitemap_index.xml')

test('SEO discovery preserves sitemap chunks and private-route exclusions', async ({ request }) => {
	const robots = await request.get('/robots.txt')
	expect(robots.status()).toBe(200)
	if (development) {
		expect(await robots.text()).toContain('Disallow: /')
	} else {
		expect(await robots.text()).toContain('/settings')
		expect(await robots.text()).toContain('/records/me')
	}
	expect(await robots.text()).not.toMatch(/^Disallow: \/record(?:\/|\s|$)/m)
	const legacy = await request.get('/sitemaps/records/0.xml')
	expect(legacy.status()).toBe(410)
	if (hasStaticSitemap) {
		const sitemap = await request.get('/sitemap.xml')
		expect(sitemap.status()).toBe(200)
		const index = await sitemap.text()
		expect(index).toContain('<sitemapindex')
		expect(index).not.toContain('/sitemaps/records/')
		for (const group of ['users', 'levels', 'workshops', 'wiki', 'tournaments']) {
			expect(index).toContain(`/sitemaps/${group}/0.xml`)
		}
		for (const match of index.matchAll(/<loc>([^<]+)<\/loc>/g)) {
			const path = new URL(match[1] as string).pathname
			const child = await request.get(path)
			expect(child.status(), path).toBe(200)
			const xml = await child.text()
			expect(xml).toContain('<urlset')
			expect(xml).not.toMatch(/<loc>[^<]*\/(?:record\/|settings|records\/me)/)
		}
	} else {
		expect((await request.get('/sitemap.xml')).status()).toBe(404)
	}
})

test('AI Ready discovery excludes private routes', async ({ request }) => {
	for (const path of ['/llms.txt', '/llms-full.txt', '/sitemap.md']) {
		const response = await request.get(path)
		expect(response.status(), path).toBe(200)
		const text = await response.text()
		expect(text, path).not.toMatch(
			/https:\/\/zeepki\.st\/(?:settings|records\/me)(?:[/.\s"<#?]|$)/,
		)
	}
})

test('record detail sends crawlable noindex directives', async ({ request }) => {
	const record = await request.get('/record/9001')
	expect(record.status()).toBe(200)
	expect(record.headers()['x-robots-tag']).toContain('noindex')
	expect(await record.text()).toMatch(/<meta name="robots" content="[^"]*noindex/)
})

test('production sitemap lists dynamic routes and prerenders Nuxt Content pages', async ({
	request,
}) => {
	test.skip(!hasStaticSitemap)
	for (const [group, path] of [
		['users', '/user/76561198000000777'],
		['levels', '/level/fixture-hydration-level'],
		['workshops', '/workshop/777'],
		['tournaments', '/totw/fixture-0'],
		['tournaments', '/totm/fixture-1'],
		['tournaments', '/totd/fixture-2'],
	] as const) {
		const sitemap = await request.get(`/sitemaps/${group}/0.xml`)
		expect(await sitemap.text()).toContain(`https://zeepki.st${path}</loc>`)
		expect(existsSync(`.output/public${path}/index.html`), path).toBe(false)
	}
	for (const path of [
		'/developer/graphql',
		'/privacy',
		'/terms',
		'/wiki',
		'/wiki/getting-started',
		'/wiki/setup-modkist',
	]) {
		expect(existsSync(`.output/public${path}/index.html`), path).toBe(true)
		expect((await request.get(path)).status(), path).toBe(200)
	}
	const wikiSitemap = await request.get('/sitemaps/wiki/0.xml')
	expect(await wikiSitemap.text()).toContain('https://zeepki.st/wiki/getting-started</loc>')
})

test('production sitemap build keeps Modkist release data current', async ({ page }) => {
	test.skip(!hasStaticSitemap)
	await page.route('**/api/modkist/releases', (route) =>
		route.fulfill({
			json: {
				stable: {
					tagName: 'fixture-current-release',
					publishedAt: '2026-10-01T00:00:00Z',
					assets: { msi: { size: 1024 } },
				},
				prerelease: null,
			},
		}),
	)
	await page.goto('/wiki/setup-modkist', { waitUntil: 'domcontentloaded' })
	await expect(page.getByText('fixture-current-release', { exact: true })).toBeVisible()
})

test('AI Ready serves public Markdown and preserves HTML responses', async ({ request }) => {
	for (const path of ['/support', '/privacy']) {
		const html = await request.get(path, { headers: { accept: 'text/html' } })
		expect(html.status(), path).toBe(200)
		expect(html.headers()['content-type']).toContain('text/html')
		expect(await html.text()).toContain('<!DOCTYPE html>')
		const negotiated = await request.get(path, {
			headers: { accept: 'text/markdown' },
			maxRedirects: 0,
		})
		expect(negotiated.status(), path).toBe(307)
		expect(negotiated.headers().location).toContain(`${path}.md`)
		const markdown = await request.get(`${path}.md`)
		expect(markdown.status(), path).toBe(200)
		expect(markdown.headers()['content-type']).toContain('text/markdown')
		expect(await markdown.text()).not.toContain('<!DOCTYPE html>')
	}
})

test('signed OG images render and Records routes share one card', async ({ request }) => {
	test.setTimeout(120_000)
	const images = new Map<string, string>()
	for (const path of [
		'/',
		'/adventure/a',
		'/cosmetic/1',
		'/cosmetics',
		'/developer',
		'/developer/graphql',
		'/levels',
		'/mod/zeepkist-gtr',
		'/mods',
		'/privacy',
		'/records',
		'/record/9001',
		'/settings',
		'/super-league',
		'/super-league/season-777',
		'/super-league/season-777/round-1',
		'/super-league/season-777/round-1/level-777',
		'/terms',
		'/totd',
		'/totw',
		'/totm',
		'/user/76561198000000777',
		'/users',
		'/wiki',
		'/wiki/setup-modkist',
	]) {
		const html = await request.get(path)
		expect(html.status(), path).toBe(200)
		const image = (await html.text()).match(
			/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/,
		)?.[1]
		expect(image, path).toBeTruthy()
		if (!image) throw new Error(`Missing OG image for ${path}`)
		const url = new URL(image.replaceAll('&amp;', '&'), 'http://127.0.0.1:4173')
		images.set(path, url.pathname)
		const response = await request.get(`${url.pathname}${url.search}`)
		expect(response.status(), path).toBe(200)
		expect(response.headers()['content-type']).toContain('image/png')
		const bytes = await response.body()
		expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
		expect(bytes.readUInt32BE(16)).toBe(1200)
		expect(bytes.readUInt32BE(20)).toBe(630)
		await test.info().attach(`OG image ${path}`, { body: bytes, contentType: 'image/png' })
		if (hasStaticSitemap && path === '/privacy') {
			expect(url.pathname).toMatch(/^\/_og\/s\//)
		} else if (!development && url.pathname.startsWith('/_og/d/')) {
			expect(decodeURIComponent(url.pathname)).toContain(',s_')
			const tampered = url.pathname.replace(/(%2C|,)s_/i, '$1s_invalid')
			expect((await request.get(tampered)).status()).toBe(403)
		}
	}
	expect(images.get('/records')).toBe(images.get('/record/9001'))
	expect(decodeURIComponent(images.get('/totd') ?? '')).toContain('2026-12-04')
	expect(decodeURIComponent(images.get('/totw') ?? '')).toContain('2026-w49')
	expect(decodeURIComponent(images.get('/totm') ?? '')).toContain('2026-12')
})

test('level OG image fetches only cover data and reuses a warm PNG', async ({ request }) => {
	const level = `fixture-og-level-${test.info().project.name}`
	const path = `/level/${level}`
	const html = await request.get(path)
	expect(html.ok()).toBe(true)
	const image = (await html.text()).match(
		/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/,
	)?.[1]
	if (!image) throw new Error(`Missing OG image for ${path}`)
	const url = new URL(image.replaceAll('&amp;', '&'))
	const imagePath = `${url.pathname}${url.search}`
	const readQueries = async () =>
		(await (
			await request.get(`http://127.0.0.1:4198/__test/og-queries?level=${level}`)
		).json()) as Array<{ query: string; bytes: number }>

	const before = await readQueries()
	const baseline = before.find(({ query }) => query.includes('query ZC_LevelDetail('))
	if (!baseline) throw new Error('Missing full level query from page SSR')
	const cold = await request.get(imagePath)
	expect(cold.ok()).toBe(true)
	expect(cold.headers()['content-type']).toContain('image/png')
	const queries = (await readQueries()).slice(before.length)
	expect(queries).toEqual([
		{ query: expect.stringContaining('query ZC_OgLevel'), bytes: expect.any(Number) },
	])
	expect(queries[0]?.query).not.toMatch(/records|leaderboard|aggregates|totalCount/i)
	expect(queries[0]?.bytes).toBeLessThan(baseline.bytes)
	await test.info().attach('GraphQL response size', {
		body: JSON.stringify({ fullLevelBytes: baseline.bytes, ogLevelBytes: queries[0]?.bytes }),
		contentType: 'application/json',
	})

	if (!development && url.pathname.startsWith('/_og/d/')) {
		expect(cold.headers()['x-og-cache']).toBe('MISS')
		expect(cold.headers()['cache-control']).toContain('max-age=86400')
		const warm = await request.get(imagePath)
		expect(warm.headers()['x-og-cache']).toBe('HIT')
		expect(await warm.body()).toEqual(await cold.body())
		expect((await readQueries()).length).toBe(before.length + 1)
	}
})
