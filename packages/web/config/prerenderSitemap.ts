import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import {
	Zc_SitemapLevelsPageDocument,
	Zc_SitemapMaxIdsDocument,
	Zc_SitemapSuperLeagueLevelsPageDocument,
	Zc_SitemapSuperLeagueRoundsPageDocument,
	Zc_SitemapSuperLeagueSeasonsPageDocument,
	Zc_SitemapTrackTournamentsPageDocument,
	Zc_SitemapUsersPageDocument,
	Zc_SitemapWorkshopsPageDocument,
	type Zc_SitemapWorkshopsPageQuery,
} from '@zeepkist/graphql/generated'
import { getOperationAST, print } from 'graphql'

import {
	superLeagueLevelPath,
	superLeagueRoundPath,
	superLeagueSeasonPath,
} from '../app/utils/superLeagueRoutes'
import { tournamentPath } from '../app/utils/tournament'
import {
	renderSitemapXml,
	SITEMAP_GROUPS,
	type SitemapEntry,
	type SitemapGroup,
	type SitemapMaxIds,
	sitemapPageCount,
	sitemapPagePath,
	sitemapPageRange,
} from '../server/utils/sitemap-pure'

type SitemapQueryTiming = { calls: number; totalMs: number; maxMs: number }

function sitemapClient(endpoint: string, timings: Map<string, SitemapQueryTiming>) {
	return async function fetchGraphql<TData, TVariables>(
		document: TypedDocumentNode<TData, TVariables>,
		variables: TVariables,
	): Promise<TData> {
		const operation = getOperationAST(document)?.name?.value ?? 'Sitemap query'
		const start = performance.now()
		try {
			const response = await fetch(endpoint, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ query: print(document), variables }),
				signal: AbortSignal.timeout(10_000),
			})
			if (!response.ok) throw new Error(`HTTP ${response.status}`)
			const { data, errors } = (await response.json()) as {
				data?: TData
				errors?: Array<{ message: string }>
			}
			if (errors?.length || !data) throw new Error(errors?.[0]?.message ?? 'Missing data')
			return data
		} catch (cause) {
			throw new Error(`${operation} failed during prerender`, { cause })
		} finally {
			const elapsed = performance.now() - start
			const timing = timings.get(operation) ?? { calls: 0, totalMs: 0, maxMs: 0 }
			timing.calls++
			timing.totalMs += elapsed
			timing.maxMs = Math.max(timing.maxMs, elapsed)
			timings.set(operation, timing)
		}
	}
}

type SitemapClient = ReturnType<typeof sitemapClient>

async function fetchSitemapPage(
	fetchGraphql: SitemapClient,
	group: SitemapGroup,
	page: number,
	now: string,
): Promise<SitemapEntry[]> {
	const range = sitemapPageRange(page)
	switch (group) {
		case 'users': {
			const data = await fetchGraphql(Zc_SitemapUsersPageDocument, range)
			return (
				data.users?.nodes.map((user) => ({
					loc: `/user/${String(user.steamId)}`,
					lastmod: String(user.dateUpdated ?? user.dateCreated),
				})) ?? []
			)
		}
		case 'levels': {
			const data = await fetchGraphql(Zc_SitemapLevelsPageDocument, range)
			return (
				data.levels?.nodes.map((level) => ({
					loc: `/level/${level.xxHash}`,
					lastmod: String(level.dateUpdated ?? level.dateCreated),
				})) ?? []
			)
		}
		case 'tournaments': {
			const data = await fetchGraphql(Zc_SitemapTrackTournamentsPageDocument, {
				...range,
				now,
			})
			return (
				data.trackTournaments?.nodes.flatMap((tournament) => {
					if (tournament.type !== 0 && tournament.type !== 1 && tournament.type !== 2)
						return []
					return [
						{
							loc: tournamentPath(tournament.type, tournament.slug),
							lastmod: String(tournament.dateUpdated ?? tournament.dateCreated),
						},
					]
				}) ?? []
			)
		}
		case 'super-league-seasons': {
			const data = await fetchGraphql(Zc_SitemapSuperLeagueSeasonsPageDocument, range)
			return (
				data.zslSeasons?.nodes.map((season) => ({
					loc: superLeagueSeasonPath(season.id),
					lastmod: String(season.dateUpdated ?? season.dateCreated),
				})) ?? []
			)
		}
		case 'super-league-rounds': {
			const data = await fetchGraphql(Zc_SitemapSuperLeagueRoundsPageDocument, range)
			return (
				data.zslRounds?.nodes.flatMap((round) => {
					if (!round.season) return []
					return [
						{
							loc: superLeagueRoundPath(round.season.id, round.round),
							lastmod: String(round.dateUpdated ?? round.dateCreated),
						},
					]
				}) ?? []
			)
		}
		case 'super-league-levels': {
			const data = await fetchGraphql(Zc_SitemapSuperLeagueLevelsPageDocument, range)
			return (
				data.zslLevels?.nodes.flatMap((level) => {
					if (!level.round?.season) return []
					return [
						{
							loc: superLeagueLevelPath(
								level.round.season.id,
								level.round.round,
								level.id,
							),
							lastmod: String(level.dateUpdated ?? level.dateCreated),
						},
					]
				}) ?? []
			)
		}
	}
}

export async function buildSitemapInventory(endpoint: string, rootDir: string) {
	const timings = new Map<string, SitemapQueryTiming>()
	const fetchGraphql = sitemapClient(endpoint, timings)
	const now = new Date().toISOString()
	const data = await fetchGraphql(Zc_SitemapMaxIdsDocument, { now })
	const maxIds: SitemapMaxIds = {
		users: data.users?.nodes[0]?.id ?? 0,
		levels: data.levels?.nodes[0]?.id ?? 0,
		tournaments: data.trackTournaments?.nodes[0]?.id ?? 0,
		'super-league-seasons': data.zslSeasons?.nodes[0]?.id ?? 0,
		'super-league-rounds': data.zslRounds?.nodes[0]?.id ?? 0,
		'super-league-levels': data.zslLevels?.nodes[0]?.id ?? 0,
	}
	const shards = new Map<string, SitemapEntry[]>()
	function addShard(path: string, entries: SitemapEntry[]) {
		if (entries.length) shards.set(path, entries)
	}

	for (const group of SITEMAP_GROUPS) {
		const pageCount = sitemapPageCount(maxIds[group])
		for (let page = 0; page < pageCount; page++) {
			const entries = await fetchSitemapPage(fetchGraphql, group, page, now)
			addShard(sitemapPagePath(group, page), entries)
		}
	}

	let after: string | null = null
	for (let page = 0; ; page++) {
		const response: Zc_SitemapWorkshopsPageQuery = await fetchGraphql(
			Zc_SitemapWorkshopsPageDocument,
			{ after },
		)
		const workshopItems = response.workshopItems
		if (!workshopItems) throw new Error('Missing workshop sitemap connection')
		const entries = workshopItems.nodes.map((item) => ({
			loc: `/workshop/${String(item.workshopId)}`,
			lastmod: String(item.dateUpdated ?? item.dateCreated),
		}))
		addShard(`/sitemaps/workshops/${page}.xml`, entries)
		const { endCursor, hasNextPage } = workshopItems.pageInfo
		if (!hasNextPage) break
		if (typeof endCursor !== 'string' || !endCursor || endCursor === after)
			throw new Error('Workshop sitemap cursor did not advance')
		after = endCursor
	}

	const wikiFiles = await readdir(join(rootDir, 'content/wiki'), { recursive: true })
	const wikiEntries = wikiFiles
		.filter((file) => file.endsWith('.md'))
		.map((file) => ({
			loc: `/wiki/${file
				.replaceAll('\\', '/')
				.replace(/\.md$/, '')
				.replace(/(^|\/)index$/, '')}`.replace(/\/$/, ''),
		}))
		.sort((a, b) => a.loc.localeCompare(b.loc))
	addShard('/sitemaps/wiki/0.xml', wikiEntries)
	const contentRoutes = [
		'/developer/graphql',
		'/privacy',
		'/terms',
		...wikiEntries.map(({ loc }) => loc),
	]
	return { contentRoutes, shards, timings }
}

export async function writeSitemapShards(
	publicDir: string,
	origin: string,
	shards: Map<string, SitemapEntry[]>,
) {
	for (const [path, entries] of shards) {
		const file = join(publicDir, path.slice(1))
		await mkdir(dirname(file), { recursive: true })
		await writeFile(
			file,
			renderSitemapXml(entries, (loc) => new URL(loc, origin).href),
		)
	}
}
