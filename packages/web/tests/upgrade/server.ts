import { Kind, parse } from 'graphql'

import { applyDiscordFixtures, previewContest } from './discord-fixtures'
import { applyMedalFixtures } from './medal-fixtures'
import { applyRedesignFixtures } from './redesign-fixtures'

const headers = {
	'access-control-allow-origin': 'http://127.0.0.1:4173',
	'access-control-allow-credentials': 'true',
	'access-control-allow-headers': 'content-type',
	'access-control-allow-methods': 'GET, POST, OPTIONS',
	'cache-control': 'no-store',
}
const connection = {
	nodes: [],
	edges: [],
	totalCount: 0,
	pageInfo: {
		hasNextPage: false,
		hasPreviousPage: false,
		startCursor: null,
		endCursor: null,
	},
}

const fixtureLevel = {
	id: 9001,
	xxHash: 'fixture-hydration-level',
	publiclyVisible: true,
	adventure: false,
	dateCreated: '2026-10-01T00:00:00Z',
	levelItems: {
		nodes: [
			{
				name: 'Fixture hydration level',
				imageUrl: '',
				fileUid: 'fixture-hydration-uid',
				fileAuthor: 'Fixture author',
				authorId: '76561198000000000',
				workshopId: '123',
				validationTimeAuthor: 42,
				validationTimeGold: 45,
				validationTimeSilver: 50,
				validationTimeBronze: 60,
				author: { id: 1, steamId: '76561198000000000', steamName: 'Fixture author' },
			},
		],
	},
	levelPoints: null,
	records: { ...connection },
	periodRecords: { ...connection },
	personalBestGlobals: { ...connection },
	votes: { ...connection, groupedAggregates: [] },
	favourites: { ...connection },
	viewerFavourites: { ...connection },
	trackTournaments: { ...connection },
	worldRecordGlobal: null,
}

const fixtureMods = [
	{
		id: 9101,
		name: 'Fixture GTR',
		name_id: 'zeepkist-gtr',
		summary: 'Fixture ghost racing',
		description: '<p>Fixture GTR description</p>',
		status: 1,
		visible: 1,
		tags: [{ name: 'Plugin' }, { name: 'Racing' }],
	},
	{
		id: 9102,
		name: 'Fixture Timer',
		name_id: 'fixture-timer',
		summary: 'Fixture timing plugin',
		status: 1,
		visible: 1,
		tags: [{ name: 'Plugin' }, { name: 'Timing' }],
	},
]

const ogQueries = new Map<string, Array<{ query: string; bytes: number }>>()

// Local upstreams keep SSR, sitemap, and authentication checks independent of production services.
const server = Bun.serve({
	hostname: '127.0.0.1',
	port: Number(process.env.WEB_TEST_UPSTREAM_PORT ?? 4198),
	async fetch(request, server) {
		const url = new URL(request.url)
		if (request.headers.get('upgrade') === 'websocket' && server.upgrade(request)) return
		if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
		if (url.pathname === '/healthz') return new Response('OK')
		if (url.pathname === '/__test/og-queries')
			return Response.json(ogQueries.get(url.searchParams.get('level') ?? '') ?? [])
		if (url.pathname.startsWith('/modio/')) {
			if (url.pathname.endsWith('/tags'))
				return Response.json(
					{ data: [{ tags: ['Plugin', 'Racing', 'Timing', 'Utility'] }] },
					{ headers },
				)
			if (url.pathname.endsWith('/dependencies'))
				return Response.json(
					{
						data: [
							{
								id: 9103,
								name: 'Fixture SDK',
								name_id: 'fixture-sdk',
								status: 1,
								visible: 1,
							},
						],
					},
					{ headers },
				)
			const slug = url.searchParams.get('name_id')
			const search = url.searchParams.get('name-lk')?.toLowerCase() ?? ''
			const tags = url.searchParams.get('tags')?.split(',') ?? []
			const mods = fixtureMods.filter(
				(mod) =>
					(!slug || mod.name_id === slug) &&
					mod.name.toLowerCase().includes(search) &&
					tags.every((tag) => mod.tags.some((item) => item.name === tag)) &&
					String(mod.id) !== url.searchParams.get('id-not-in'),
			)
			const limit = Number(url.searchParams.get('_limit') ?? 24)
			const offset = Number(url.searchParams.get('_offset') ?? 0)
			const data = mods.slice(offset, offset + limit)
			return Response.json(
				{
					data,
					result_count: data.length,
					result_total: mods.length,
					result_limit: limit,
					result_offset: offset,
				},
				{ headers },
			)
		}
		if (url.pathname === '/graphql') {
			const { query, variables } = (await request.json()) as {
				query: string
				variables?: {
					recordId?: number
					xxHash?: string
					type?: number
					after?: string
					before?: string
					last?: number
					viewerId?: number
					includeViewer?: boolean
					workshopId?: string
					series?: string
				}
			}
			const ogTestLevel = variables?.xxHash?.startsWith('fixture-og-level-')
				? variables.xxHash
				: undefined
			const document = parse(query)
			const data: Record<string, unknown> = {}
			const fragments = new Map(
				document.definitions.flatMap((definition) =>
					definition.kind === Kind.FRAGMENT_DEFINITION
						? [[definition.name.value, definition] as const]
						: [],
				),
			)
			function fields(selections: import('graphql').SelectionSetNode['selections']) {
				for (const field of selections) {
					if (field.kind === Kind.FRAGMENT_SPREAD) {
						const fragment = fragments.get(field.name.value)
						if (fragment) fields(fragment.selectionSet.selections)
					} else if (field.kind === Kind.FIELD) {
						const key = field.alias?.value ?? field.name.value
						data[key] = field.selectionSet?.selections.some(
							(child) =>
								child.kind === Kind.FIELD &&
								['nodes', 'edges', 'pageInfo', 'totalCount', 'aggregates'].includes(
									child.name.value,
								),
						)
							? { ...connection }
							: null
					}
				}
			}
			for (const definition of document.definitions) {
				if (definition.kind === Kind.OPERATION_DEFINITION)
					fields(definition.selectionSet.selections)
			}
			if (query.includes('ZC_SupporterBadges')) {
				data.donations = {
					...connection,
					nodes: [
						{
							discordUserid: '99001',
							isSubscriptionPayment: true,
							tierName: 'Fixture tier',
						},
						{ discordUserid: '99051', isSubscriptionPayment: false, tierName: null },
					],
				}
			}
			if (query.includes('ZC_SupporterUsers')) {
				data.users = {
					...connection,
					nodes: [
						{ id: 1, discordId: '99001' },
						{ id: 51, discordId: '99051' },
					],
				}
			}
			if (query.includes('ZC_TrackTournamentOverall')) {
				const monthly = variables?.type === 1
				const daily = variables?.type === 2
				const rows = Array.from({ length: 51 }, (_, index) => ({
					userId: index + 1,
					rank: index < 2 ? 1 : index + 1,
					totalPoints: index < 2 ? 1000 : 1000 - index * 2,
					eventsPlayed: 1,
					user: {
						steamId: index === 4 ? null : String(76561198000000000n + BigInt(index)),
						steamName:
							index === 4
								? 'Player without profile'
								: `${daily ? 'Daily' : monthly ? 'Monthly' : 'Weekly'} player ${index + 1}${index === 3 ? ' VeryLongUnbrokenPlayerName'.repeat(8) : ''}`,
					},
				}))
				const lastPage = Boolean(variables?.after || (variables?.last && !variables.before))
				const standings = {
					...connection,
					totalCount: 51,
					nodes: lastPage ? rows.slice(50) : rows.slice(0, 50),
					pageInfo: {
						startCursor: lastPage ? 'overall-51' : 'overall-1',
						endCursor: lastPage ? 'overall-51' : 'overall-50',
						hasNextPage: !lastPage,
						hasPreviousPage: lastPage,
					},
				}
				data.period = {
					standings,
					viewer: {
						nodes: variables?.includeViewer
							? rows.filter((row) => row.userId === variables.viewerId)
							: [],
					},
					eligibleEventCount: 1,
					periodStart: '2026-08-01T06:00:00Z',
					periodEnd: '2026-11-01T06:00:00Z',
					lastUpdatedAt: '2026-11-01T06:02:00Z',
				}
			}
			const sitemapDate = { dateCreated: '2026-10-01T00:00:00Z' }
			if (query.includes('ZC_SitemapMaxIds')) {
				data.users = { nodes: [{ id: 1 }] }
				data.levels = { nodes: [{ id: 1 }] }
				data.trackTournaments = { nodes: [{ id: 3 }] }
			}
			if (query.includes('ZC_SitemapUsersPage'))
				data.users = { nodes: [{ steamId: '76561198000000777', ...sitemapDate }] }
			if (query.includes('ZC_SitemapLevelsPage'))
				data.levels = { nodes: [{ xxHash: fixtureLevel.xxHash, ...sitemapDate }] }
			if (query.includes('ZC_SitemapTrackTournamentsPage'))
				data.trackTournaments = {
					nodes: [0, 1, 2].map((type) => ({
						type,
						slug: `fixture-${type}`,
						...sitemapDate,
					})),
				}
			if (query.includes('ZC_SitemapWorkshopsPage'))
				data.workshopItems = {
					nodes: [{ workshopId: '777', ...sitemapDate }],
					pageInfo: { endCursor: 'fixture', hasNextPage: false },
				}
			if (query.includes('ZC_GlobalMetrics')) {
				const dates: Record<string, string> = {
					asOf: '2026-11-06T12:00:00Z',
					dayStart: '2026-11-06T00:00:00Z',
					yesterdayStart: '2026-11-05T00:00:00Z',
					monthStart: '2026-11-01T00:00:00Z',
					lastMonthStart: '2026-10-01T00:00:00Z',
					timeZone: 'Europe/London',
				}
				data.globalMetrics = Object.fromEntries(
					(fragments.get('ZC_GlobalMetrics')?.selectionSet.selections ?? []).flatMap(
						(field) =>
							field.kind === Kind.FIELD
								? [[field.name.value, dates[field.name.value] ?? '1']]
								: [],
					),
				)
			}
			if (query.includes('ZC_DashboardCritical'))
				data.trendingLevels = { ...connection, nodes: [fixtureLevel] }
			if (query.includes('ZC_DashboardHotLevels'))
				data.levels = { ...connection, nodes: [fixtureLevel] }
			if (query.includes('query ZC_OgLevel(') && ogTestLevel) {
				const { publiclyVisible, levelItems } = fixtureLevel
				data.levelByXxHash = {
					publiclyVisible,
					levelItems: {
						nodes: levelItems.nodes.map(({ name, imageUrl, author }) => ({
							name,
							imageUrl,
							author: { steamName: author.steamName },
						})),
					},
				}
			}
			if (
				query.includes('ZC_LevelDetail') &&
				(variables?.xxHash === fixtureLevel.xxHash || ogTestLevel)
			)
				data.levelByXxHash = { ...fixtureLevel, xxHash: variables?.xxHash }
			if (query.includes('ZC_LevelDetail')) {
				const previewLevel = [
					{
						hash: 'fixture-adventure-a',
						name: 'A-01',
						adventure: true,
						workshopId: '123',
					},
					{
						hash: 'fixture-adventure-cl',
						name: 'CL-01',
						adventure: true,
						workshopId: '123',
					},
					{
						hash: 'fixture-adventure-unknown',
						name: 'Unknown series',
						adventure: true,
						workshopId: '123',
					},
					{
						hash: 'fixture-adventure-no-workshop',
						name: 'A-01',
						adventure: true,
						workshopId: null,
					},
					{
						hash: 'fixture-non-adventure-a',
						name: 'A-01',
						adventure: false,
						workshopId: '123',
					},
				].find((entry) => entry.hash === variables?.xxHash)
				if (previewLevel)
					data.levelByXxHash = {
						...fixtureLevel,
						xxHash: previewLevel.hash,
						adventure: previewLevel.adventure,
						levelItems: {
							nodes: [
								{
									...fixtureLevel.levelItems.nodes[0],
									name: previewLevel.name,
									workshopId: previewLevel.workshopId,
								},
							],
						},
					}
			}
			if (query.includes('ZC_TrackTournamentPlaylist')) {
				data.trackTournaments = {
					...connection,
					nodes: [
						{
							level: {
								levelItems: {
									nodes: [
										{
											fileUid: 'fixture-level',
											workshopId: '123',
											name: 'Fixture level',
											fileAuthor: 'Fixture author',
											validationTimeAuthor: 42,
										},
									],
								},
								worldRecordGlobal: { record: { time: 40 } },
							},
						},
					],
				}
			}
			if (
				query.includes('ZC_RecordDetail') &&
				[9001, 9002].includes(variables?.recordId ?? 0)
			) {
				data.record = {
					id: variables?.recordId,
					levelId: 9001,
					userId: 1,
					time: 42,
					dateCreated: '2026-10-01T00:00:00Z',
					gameVersion: '18.2',
					modVersion: 'fixture',
					splits: [],
					speeds: [],
					recordMedia:
						variables?.recordId === 9002
							? {
									ghostUrl: 'https://cdn.zeepki.st/fixtures/worker-zeros.ghost',
									dateCreated: '2026-10-01T00:00:00Z',
									dateUpdated: null,
								}
							: null,
					recordStatistic: null,
					user: { id: 1, steamId: '76561198000000000', steamName: 'Fixture player' },
					worldRecordGlobals: { totalCount: 0 },
					personalBestGlobals: { totalCount: 1 },
					userPointContributions: { nodes: [] },
					level: {
						id: 9001,
						xxHash: 'fixture-ghost',
						publiclyVisible: true,
						worldRecordGlobal: null,
						levelItems: {
							nodes: [
								{
									name: 'Fixture ghost level',
									imageUrl: '',
									authorId: '76561198000000000',
									workshopId: '123',
								},
							],
						},
					},
				}
			}
			applyDiscordFixtures(data, query, variables, fixtureLevel)
			applyMedalFixtures(data, query, variables, fixtureLevel)
			applyRedesignFixtures(data, query, variables ?? {}, fixtureLevel)
			if (ogTestLevel) {
				const queries = ogQueries.get(ogTestLevel) ?? []
				queries.push({ query, bytes: Buffer.byteLength(JSON.stringify({ data })) })
				ogQueries.set(ogTestLevel, queries)
			}
			return Response.json({ data }, { headers })
		}
		if (url.pathname === '/auth/web/refresh') {
			const response = Response.json({ success: true }, { headers })
			for (const cookie of [
				'zeepcentral_access_token=fake-access; Path=/; HttpOnly',
				'zeepcentral_refresh_token=fake-refresh; Path=/; HttpOnly',
				'zeepcentral_steam_id=76561198000000000; Path=/',
			])
				response.headers.append('set-cookie', cookie)
			return response
		}
		if (url.pathname === '/super-league/contests') return Response.json([], { headers })
		if (
			url.pathname === '/super-league/submission-overview' &&
			url.searchParams.get('roundId') === '777'
		)
			return Response.json(
				{
					contest: previewContest,
					submissions: [10, 200].map((points, index) => ({
						id: 800 + index,
						workshopId: String(801 + index),
						fileUid: String(802 + index),
						name: `Preview entry ${index}`,
						authors: [],
						authorNames: ['Preview author'],
						level: {
							id: 800 + index,
							xxHash: `preview-ballot-${index}`,
							name: `Preview entry ${index}`,
							points,
							imageUrl:
								index === 0 ? '/favicon-32x32.png' : '/android-chrome-512x512.png',
						},
					})),
					validCount: 2,
					totalCount: 2,
				},
				{ headers },
			)
		if (
			url.pathname === '/super-league/vote-results' &&
			url.searchParams.get('roundId') === '777'
		)
			return Response.json(
				{
					roundId: 777,
					categories: [
						{
							voteType: 1,
							state: 'published',
							deadline: null,
							totalVotes: 42,
							levels: [
								{
									levelId: 777,
									xxHash: fixtureLevel.xxHash,
									name: 'Preview voted level',
									authorNames: ['Preview author'],
									authorIds: [],
									imageUrl: null,
									votes: 42,
								},
							],
						},
					],
				},
				{ headers },
			)
		if (url.pathname === '/turnstile/verify')
			return Response.json({ success: true }, { headers })
		if (url.pathname === '/user/discord/link-code') {
			return request.headers.get('cookie')?.includes('zeepcentral_access_token=fake-access')
				? Response.json(
						{ code: 'FAKE-CODE', expiresAt: '2026-10-17T23:00:00Z' },
						{ headers },
					)
				: Response.json({ code: 401 }, { status: 401, headers })
		}
		if (url.pathname === '/super-league/submission-overview')
			return Response.json(
				{
					contest: null,
					submissions: [],
					validCount: 0,
					totalCount: 0,
				},
				{ headers },
			)
		return Response.json({ message: 'Fixture unavailable' }, { status: 404, headers })
	},
	websocket: {
		message(socket, message) {
			const payload = JSON.parse(String(message)) as { type: string; id?: string }
			if (payload.type === 'connection_init')
				socket.send(JSON.stringify({ type: 'connection_ack' }))
			if (payload.type === 'subscribe')
				socket.send(JSON.stringify({ id: payload.id, type: 'complete' }))
			if (payload.type === 'ping') socket.send(JSON.stringify({ type: 'pong' }))
		},
	},
})

if (process.env.WEB_TEST_BUILD_FIXTURE === 'true') console.log(server.url.href)
