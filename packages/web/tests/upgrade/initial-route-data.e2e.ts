import { expect } from '@playwright/test'
import { test } from '../support/browser'

test('initial HTML includes Time Attack results, archives, and season levels across formats', async ({
	request,
}) => {
	for (const [format, route, archiveSlug] of [
		['Day', '/totd', '2026-11-11'],
		['Week', '/totw', '2026-w01'],
		['Month', '/totm', '2026-01'],
	]) {
		for (const [path, data] of [
			[route, [`SSR ${format} Racer`]],
			[`${route}/overall`, [`SSR ${format} Overall Racer`, `SSR ${format} Archive`]],
			[`${route}/archive`, [`SSR ${format} Archive`, `SSR ${format} Racer`]],
			[`${route}/${archiveSlug}`, ['Preview player 1']],
		]) {
			const response = await request.get(path as string)
			expect(response.status(), String(path)).toBe(200)
			const main = (await response.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] ?? ''
			for (const value of data) expect(main.includes(value), `${path}: ${value}`).toBe(true)
		}
	}
})

test('initial level and Workshop HTML includes the visible collections and record rows', async ({
	request,
}) => {
	const response = await request.get('/level/fixture-hydration-level')
	expect(response.status()).toBe(200)
	const html = await response.text()
	const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] ?? ''
	const section = (id: string) =>
		main.match(new RegExp(`aria-labelledby="${id}"[\\s\\S]*?</section>`))?.[0] ?? ''
	for (const id of ['personal-bests-heading', 'recent-records-heading']) {
		expect(section(id)).toContain('Preview player 1')
	}
	expect(section('level-workshop-heading')).toContain('Fixture Workshop Pack')
	expect(section('level-similar-heading')).toContain('SSR Similar Track')
	expect(section('level-points-heading')).toContain('<polyline')
	expect(html).toContain('12346')

	const workshop = await request.get('/workshop')
	expect(workshop.status()).toBe(200)
	const workshopMain = (await workshop.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] ?? ''
	expect(workshopMain).toContain('Fixture Workshop Pack')
})
