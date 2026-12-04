const players = [
	'Fixture Racer One',
	'Fixture Racer Two',
	'Fixture Racer Three',
	'Fixture Racer Four',
].map((steamName, index) => ({
	userId: index + 1,
	rank: index + 1,
	completedLevels: 24 - index,
	totalLevels: 24,
	remainingLevels: index,
	totalTimeMs: String(100_000 + index * 1000),
	isComplete: index === 0,
	user: { id: index + 1, steamId: String(76561198000000000n + BigInt(index)), steamName },
}))

export function fixtureAdventureScope(
	series: string | null,
	after?: string,
	live = false,
	viewerId?: number,
) {
	const rows = after ? players.slice(3) : players.slice(0, 3)
	const entries = rows.map((node) => ({
		cursor: String(node.rank),
		node: live && node.rank === 1 ? { ...node, totalTimeMs: '90000' } : node,
	}))
	return {
		series,
		totalLevels: 24,
		totalPlayers: players.length,
		podium: {
			nodes:
				entries[0]?.node.rank === 1 ? entries.map(({ node }) => node) : players.slice(0, 3),
		},
		entries: {
			edges: entries,
			totalCount: players.length,
			pageInfo: {
				startCursor: entries[0]?.cursor,
				endCursor: entries.at(-1)?.cursor,
				hasNextPage: !after,
				hasPreviousPage: Boolean(after),
			},
		},
		playerEntry: players.find((player) => player.userId === viewerId) ?? null,
	}
}

export function applyRedesignFixtures(
	data: Record<string, unknown>,
	query: string,
	variables: {
		workshopId?: unknown
		slug?: string
		series?: unknown
		after?: string
		userId?: number
		type?: number
		seasonId?: number
		viewerId?: number
	},
	level: Record<string, unknown>,
) {
	const author = { id: 1, steamId: '76561198000000000', steamName: 'Fixture author' }
	const card = {
		...level,
		worldRecordGlobal: { record: { id: 9876, time: 42.321, medal: 3 }, user: author },
	}
	const isTournamentIndex = query.includes('query ZC_TrackTournamentIndex(')
	const isFixtureTournament =
		variables.slug === '2026-12-04' && query.includes('query ZC_TrackTournamentDetail(')
	if (variables.type === 2 && (isTournamentIndex || isFixtureTournament)) {
		const now = Date.now()
		const tournament = {
			id: 3,
			type: 2,
			slug: '2026-12-04',
			startAt: new Date(now - 3_600_000).toISOString(),
			endAt: new Date(now + 3_600_000).toISOString(),
			finalizedAt: null,
			level: { ...level, levelItems: { nodes: [{ name: 'Fixture Track' }] } },
			trackTournamentResults: { totalCount: 0, nodes: [] },
			leaderboard: { totalCount: 0, edges: [] },
		}
		if (isTournamentIndex) {
			data.active = { nodes: [tournament] }
		} else {
			data.tournament = tournament
		}
	}
	if (
		query.includes('query ZC_WorkshopDetail(') &&
		String(variables.workshopId) === '3809417598'
	) {
		data.workshopItem = {
			workshopId: '3809417598',
			name: 'Fixture Workshop Pack',
			imageUrl: '',
			createdAt: '2026-10-01T00:00:00Z',
			updatedAt: '2026-10-02T00:00:00Z',
			fileSize: 2048,
			authorId: author.steamId,
			author,
		}
	}
	if (
		query.includes('query ZC_WorkshopLevels(') &&
		String(variables.workshopId) === '3809417598'
	) {
		const items = (level.levelItems as { nodes: object[] }).nodes
		data.levelItems = {
			nodes: Array.from({ length: 4 }, (_, index) => ({
				...items[0],
				id: index + 1,
				level: { ...card, id: Number(level.id) + index },
			})),
			totalCount: 4,
			pageInfo: {
				startCursor: '1',
				endCursor: '4',
				hasNextPage: false,
				hasPreviousPage: false,
			},
		}
	}
	if (query.includes('query ZC_AdventureSeriesCounts(')) {
		data.adventureLeaderboardScopes = { nodes: [{ series: 'a', totalLevels: 24 }] }
		data.covers = { nodes: [] }
	}
	if (query.includes('query ZC_AdventureLeaderboard(')) {
		data.adventureLeaderboard = fixtureAdventureScope(
			typeof variables.series === 'string' ? variables.series : null,
			variables.after,
			false,
			variables.viewerId,
		)
	}
	if (query.includes('query ZC_AdventureSeries(')) {
		const items = (level.levelItems as { nodes: object[] }).nodes
		data.adventureLevelMemberships = {
			nodes: [
				{
					level: {
						...card,
						adventure: true,
						levelItems: { nodes: items.map((item) => ({ ...item, name: 'A-01' })) },
					},
				},
			],
		}
	}
	if (variables.userId === 888) {
		if (query.includes('query ZC_UserTrackTournamentResults(') && variables.type === 2) {
			const now = Date.now()
			const hour = 3_600_000
			data.trackTournaments = {
				edges: [
					{ id: 2, name: 'Active fixture track', start: -1, end: 1 },
					{ id: 1, name: 'Ended fixture track', start: -48, end: -24 },
				].map(({ id, name, start, end }) => {
					const startAt = new Date(now + start * hour).toISOString()
					return {
						node: {
							id,
							type: 2,
							slug: startAt.slice(0, 10),
							startAt,
							endAt: new Date(now + end * hour).toISOString(),
							finalizedAt: null,
							level: {
								xxHash: 'medal-fixture-level',
								levelItems: { nodes: [{ name }] },
							},
							trackTournamentResults: {
								nodes: [{ userId: 888, rank: 1, time: 37.5, points: 10 }],
							},
						},
					}
				}),
				pageInfo: { hasNextPage: false, hasPreviousPage: false },
			}
		}
		const history = (secondary: boolean) => ({
			baseline: { nodes: [] },
			history: {
				groupedAggregates: ['2026-11-09', '2026-11-12'].map((date, index) => ({
					keys: [`${date}T00:00:00Z`],
					max: secondary
						? { totalPoints: 380 + index, worldRecords: 11 + index }
						: { points: 120 + index },
					min: { rank: 10 - index },
				})),
			},
		})
		if (query.includes('query ZC_UserPointsHistory(')) Object.assign(data, history(false))
		if (query.includes('query ZC_UserPointsHistorySecondary('))
			Object.assign(data, history(true))
		if (query.includes('query ZC_UserSuperLeagueSeasons(')) {
			data.zslSeasons = { nodes: [profileSeason(8), profileSeason(7)] }
			data.currentSeason = { nodes: [profileSeason(8)] }
		}
		if (query.includes('query ZC_UserSuperLeagueSeason('))
			data.zslSeason = profileSeason(variables.seasonId ?? 8)
	}
}

function profileSeason(id: number) {
	return {
		id,
		name: `Season ${id}`,
		startDate: '2026-07-01T00:00:00Z',
		endDate: '2026-08-31T00:00:00Z',
		pointsStructure: { bestOf: 4 },
		zslSeasonResults: { nodes: [{ position: 3, points: 350 }] },
		zslRounds: {
			nodes: Array.from({ length: 6 }, (_, index) => ({
				id: id * 10 + index,
				round: index + 1,
				name: `Season ${id} · Round ${index + 1}`,
				eventDate: `2026-07-${10 + index}T00:00:00Z`,
				zslRoundResults: {
					nodes: index === 4 ? [] : [{ position: index + 1, points: 100 - index }],
				},
			})),
		},
	}
}
