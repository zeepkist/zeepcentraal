import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, test } from 'vitest'

const webRoot = fileURLToPath(new URL('../..', import.meta.url))
const appRoot = join(webRoot, 'app')
const ogImageRoot = join(appRoot, 'components/OgImage')
const composablesRoot = join(appRoot, 'composables')
const graphqlQueriesRoot = join(webRoot, '../graphql/documents/web/queries')

const expectedEntries = [
	'AdventureSeries',
	'CosmeticDetail',
	'Cosmetics',
	'Dashboard',
	'Developer',
	'DeveloperGraphql',
	'LevelDetail',
	'LevelExplorer',
	'ModDetail',
	'ModExplorer',
	'Privacy',
	'Records',
	'Settings',
	'SuperLeague',
	'SuperLeagueLevel',
	'SuperLeagueRound',
	'SuperLeagueSeason',
	'Terms',
	'TrackTournament',
	'UserDetail',
	'UserRankings',
	'WikiContent',
	'WikiIndex',
] as const

const staticComponents = new Set([
	'Dashboard',
	'Records',
	'LevelExplorer',
	'UserRankings',
	'ModExplorer',
	'SuperLeague',
])

const routeEntries = [
	['pages/adventure/[series].vue', 'AdventureSeries'],
	['pages/cosmetic/[id].vue', 'CosmeticDetail'],
	['pages/cosmetics/index.vue', 'Cosmetics'],
	['pages/index.vue', 'Dashboard'],
	['pages/developer/index.vue', 'Developer'],
	['pages/developer/graphql.vue', 'DeveloperGraphql'],
	['pages/level/[xxh128].vue', 'LevelDetail'],
	['pages/levels.vue', 'LevelExplorer'],
	['pages/mod/[slug].vue', 'ModDetail'],
	['pages/mods.vue', 'ModExplorer'],
	['pages/privacy.vue', 'Privacy'],
	['pages/settings/index.vue', 'Settings'],
	['pages/settings/discord.vue', 'Settings'],
	['pages/super-league/index.vue', 'SuperLeague'],
	['pages/super-league/[seasonSlug]/[roundSlug]/[levelSlug].vue', 'SuperLeagueLevel'],
	['pages/super-league/[seasonSlug]/[roundSlug]/index.vue', 'SuperLeagueRound'],
	['pages/super-league/[seasonSlug]/index.vue', 'SuperLeagueSeason'],
	['pages/terms.vue', 'Terms'],
	['pages/totm/[slug].vue', 'TrackTournament', 1],

	['pages/totd/[slug].vue', 'TrackTournament', 2],

	['pages/totw/[slug].vue', 'TrackTournament', 0],

	['pages/user/[steamid].vue', 'UserDetail'],
	['pages/users.vue', 'UserRankings'],
	['pages/wiki/[...slug].vue', 'WikiContent'],
	['pages/wiki/index.vue', 'WikiIndex'],
] as const

function source(path: string): string {
	return readFileSync(join(appRoot, path), 'utf8')
}

function filesUnder(path: string, extension: string): string[] {
	return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
		const fullPath = join(path, entry.name)
		if (entry.isDirectory()) return filesUnder(fullPath, extension)
		return extname(entry.name) === extension ? [fullPath] : []
	})
}

function componentPropContract(componentSource: string): string {
	const matches = [...componentSource.matchAll(/\bdefineProps<\{([\s\S]*?)\}>\(\)/g)]
	expect(matches.length).toBeLessThanOrEqual(1)
	return (matches[0]?.[1] ?? '')
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/\/\/.*$/gm, '')
		.replace(/[\s;,]/g, '')
}

function ogImplementationSources(): Array<readonly [string, string]> {
	const entries = readdirSync(ogImageRoot)
		.filter((file) => file.endsWith('.takumi.vue'))
		.map(
			(file) =>
				[
					`components/OgImage/${file}`,
					readFileSync(join(ogImageRoot, file), 'utf8'),
				] as const,
		)
	const composables = readdirSync(composablesRoot)
		.filter((file) => /^useOg.*\.ts$/.test(file))
		.map(
			(file) =>
				[`composables/${file}`, readFileSync(join(composablesRoot, file), 'utf8')] as const,
		)
	return [...entries, ...composables]
}

describe('OG image component contracts', () => {
	test('provides the expected unique Takumi entries', () => {
		const actual = readdirSync(ogImageRoot)
			.filter((file) => file.endsWith('.takumi.vue'))
			.map((file) => file.slice(0, -'.takumi.vue'.length))
			.toSorted()

		expect(actual).toEqual([...expectedEntries].toSorted())
	})

	test('keeps OG island props explicit and never reads route state', () => {
		for (const component of expectedEntries) {
			const componentSource = readFileSync(
				join(ogImageRoot, `${component}.takumi.vue`),
				'utf8',
			)

			expect(componentPropContract(componentSource), component).toBe(
				component === 'TrackTournament'
					? 'slug:stringtype:TrackTournamentType'
					: staticComponents.has(component)
						? ''
						: 'slug:string',
			)
			expect(componentSource, component).not.toMatch(/\buseRoute\s*\(/)
			expect(componentSource, component).not.toMatch(/\bconst\s+slug\s*=/)
			expect(componentSource, component).toContain('<OgFrame')
			expect(componentSource, component).toMatch(
				/style="[^"]*\bfont-family:\s*DINish, sans-serif(?:;|")/,
			)
		}
	})

	test('keeps branding, typography, and numeric alignment in shared primitives', () => {
		const frame = source('components/OgFrame.vue')
		const metrics = source('components/OgMetrics.vue')
		const podium = source('components/OgPodium.vue')
		const css = source('assets/css/tailwind.css')

		expect(frame).toContain('src="/android-chrome-192x192.png"')
		expect(frame).toContain("t('common.brand')")
		expect(frame).toContain('font-family: DINish, sans-serif')
		expect(frame).toContain('font-variant-numeric: tabular-nums')
		expect(frame).toContain("font-feature-settings: 'tnum' 1")
		expect(frame).toContain("import { normaliseOgImageUrl } from '~/utils/ogImage'")
		expect(frame).toContain("import { computed } from 'vue'")
		expect(css).toContain('--font-sans: "DINish", sans-serif;')
		expect(css).toMatch(
			/@font-face\s*\{[\s\S]*?font-family:\s*["']DINish["'];[\s\S]*?font-style:\s*normal;/,
		)

		for (const numericPrimitive of [metrics, podium]) {
			expect(numericPrimitive).toContain('tabular-nums')
			expect(numericPrimitive).toContain('font-variant-numeric: tabular-nums')
			expect(numericPrimitive).toContain("font-feature-settings: 'tnum' 1")
		}
	})

	test('leaves generic page SEO free of a competing OG renderer', () => {
		const pageSeo = source('composables/usePageSeo.ts')

		expect(pageSeo).not.toContain('defineOgImage')
		expect(pageSeo).not.toContain('ZeepCentraal.takumi')
	})
})

describe('OG image route wiring', () => {
	test('publishes one shared Records card from records and record detail routes', () => {
		const recordsRoute = source('pages/records/index.vue')
		const recordRoute = source('pages/record/[recordId].vue')
		const sharedImage = source('composables/useRecordsOgImage.ts')
		const sharedImagePlugin = source('plugins/records-og-image.server.ts')

		expect(recordsRoute).toContain('useRecordsOgImage()')
		expect(recordRoute).toContain('useRecordsOgImage()')
		expect(recordsRoute).not.toContain('defineOgImage(')
		expect(recordRoute).not.toContain('defineOgImage(')
		expect(sharedImage).toContain("RECORDS_OG_PAGE_PATH = '/records'")
		expect(sharedImage).toContain("component: 'RecordsTakumi'")
		expect(sharedImage).toContain("props: { slug: 'records' }")
		expect(sharedImage).toContain('cacheKey: RECORDS_OG_COMPONENT_REVISION')
		expect(sharedImage).not.toContain('getOgImagePath(')
		expect(sharedImagePlugin).toContain('_path: RECORDS_OG_PAGE_PATH')
		expect(sharedImagePlugin).toContain('buildOgImageUrl(')
		expect(sharedImagePlugin).toContain('useState(RECORDS_OG_STATE_KEY, () => path)')
	})

	test('wires each route to its dedicated component with only a slug prop', () => {
		for (const [route, component, type] of routeEntries) {
			const routeSource = source(route)
			const calls = [
				...routeSource.matchAll(
					/\bdefineOgImage\(\s*['"]([^'"]+)['"]\s*,\s*\{\s*slug(?=\s*[:,}])/g,
				),
			].map((match) => match[1])

			expect(calls, route).toEqual([`${component}.takumi`])
			if (type !== undefined) {
				expect(routeSource, route).toContain(`type: ${type}`)
			}
		}

		const userRoute = source('pages/user/[steamid].vue')
		expect(userRoute).toContain(
			'const ogSteamId = computed(() => preserveOgStringProp(steamId.value))',
		)
		expect(userRoute).toContain("defineOgImage('UserDetail.takumi', { slug: ogSteamId })")
	})

	test('defines one renderer call for every public route pattern', () => {
		const calls = filesUnder(join(appRoot, 'pages'), '.vue').flatMap((file) =>
			[...readFileSync(file, 'utf8').matchAll(/\bdefineOgImage\(\s*['"]([^'"]+)['"]/g)].map(
				(match) => match[1],
			),
		)

		expect(calls.toSorted()).toEqual(
			routeEntries.map(([, component]) => `${component}.takumi`).toSorted(),
		)
	})
})

describe('OG image data-source contracts', () => {
	test('uses Nuxt Content only for content-backed OG data', () => {
		const content = source('composables/useOgContentData.ts')
		const developerGraphql = source('components/OgImage/DeveloperGraphql.takumi.vue')

		expect(content).toContain("queryCollection('wiki')")
		expect(content).toContain("queryCollection('legal')")
		expect(content).not.toMatch(/\buseQuery\s*\(|\buseFetch\s*\(|\$fetch\s*\(/)
		expect(developerGraphql).toContain("queryCollection('developer')")
		expect(developerGraphql).not.toMatch(/\buseQuery\s*\(|\buseFetch\s*\(|\$fetch\s*\(/)
	})

	test('reuses generated GraphQL documents without inline operations', () => {
		for (const [file, implementationSource] of ogImplementationSources()) {
			expect(implementationSource, file).not.toMatch(/from\s+['"][^'"]+\.graphql['"]/)
			expect(implementationSource, file).not.toMatch(
				/\b(?:query|mutation|subscription)\s+ZC_/,
			)

			if (implementationSource.includes('useQuery(')) {
				expect(implementationSource, file).toContain("from '@zeepkist/graphql/generated'")
			}
			if (implementationSource.includes('queryCollection(')) {
				expect([
					'components/OgImage/DeveloperGraphql.takumi.vue',
					'composables/useOgContentData.ts',
				]).toContain(file)
			}
		}
	})

	test('keeps non-GraphQL requests on same-origin Nitro routes', () => {
		for (const [file, implementationSource] of ogImplementationSources()) {
			const requests = [
				...implementationSource.matchAll(
					/\b(?:useFetch|\$fetch)(?:<[^>]+>)?\s*\(\s*([`'"])([^`'"]+)\1/g,
				),
			].map((match) => match[2] ?? '')

			for (const request of requests) {
				expect(request, file).toMatch(/^\/api\//)
			}
		}
	})

	test('keeps branded overview cards independent of live data', () => {
		for (const component of staticComponents) {
			const implementation = source(`components/OgImage/${component}.takumi.vue`)
			expect(implementation).not.toMatch(/\bawait\b|<Og(?:Standings|Metrics|Podium)/)
		}
	})

	test('selects only image metadata in OG GraphQL operations', () => {
		const queries = readFileSync(join(graphqlQueriesRoot, 'ogImages.graphql'), 'utf8')
		expect(queries).not.toMatch(/results|standings|records|totalCount|aggregates|userPoints/i)
		expect(queries).toContain('publiclyVisible')
		expect(queries).toContain('banned: { equalTo: false }')
	})

	test('keys tournament index images by the featured track and keeps legacy slug selection', () => {
		const index = source('components/tournament/TournamentIndexPage.vue')
		expect(index).toContain('active.value ?? future.value')
		expect(index).toContain("history.value[0]?.slug ?? 'no-event'")
		expect(index).toContain(
			"defineOgImage('TrackTournament.takumi', { slug: featuredSlug, type: props.type })",
		)
		const eventData = source('composables/useOgEventData.ts')
		expect(eventData).toContain('slug === root')
		expect(eventData).toContain('Zc_OgTrackTournamentIndexDocument')
	})
})
