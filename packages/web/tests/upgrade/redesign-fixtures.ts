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
		id?: unknown
		workshopId?: unknown
		slug?: string
		series?: unknown
		prefix?: string
		levelId?: number
		filter?: { and?: { levelItems?: { some?: { levelId?: { equalTo?: number } } } }[] }
		after?: string
		userId?: number
		type?: number
		seasonId?: number
		viewerId?: number
	},
	level: Record<string, unknown>,
) {
	const author = { id: 1, steamId: '76561198000000000', steamName: 'Fixture author' }
	if (query.includes('query ZC_LobbyDetail(') && String(variables.id) === '4242') {
		data.lobbyListing = {
			id: '4242',
			roomName: 'Showcase fixture lobby',
			hostId: author.steamId,
			host: author,
			isPublic: true,
			firstSeen: '2026-10-01T10:00:00Z',
			lastSeen: '2026-10-01T10:10:00Z',
			closedAt: '2026-10-01T10:10:00Z',
			players: 3,
			playerLimit: 16,
			peakPlayers: 5,
			levelName: 'Current fixture course',
			levelAuthor: author.steamName,
			levelWorkshopId: '3809417598',
			roundTime: 300,
			levelsPlayed: '1',
		}
	}
	if (
		query.includes('query ZC_LobbyRoomCover(') &&
		String(variables.workshopId) === '3809417598'
	) {
		data.workshopItem = {
			workshopId: variables.workshopId,
			imageUrl: '/workshop-cover.png',
			currentLevel: { nodes: [{ imageUrl: '/lobby-level-cover.png' }] },
		}
	}
	if (query.includes('query ZC_LobbyPlayedLevels(') && String(variables.id) === '4242') {
		data.lobbyPlayedLevels = {
			nodes: Array.from({ length: 4 }, (_, index) => ({
				levelUid: `lobby-fixture-${index}`,
				workshopId: '3809417598',
				xxHash: null,
				name: `Fixture course ${index + 1}`,
				imageUrl: null,
				authorName: author.steamName,
			})),
		}
	}
	if (query.includes('query ZC_RecordHistory(')) {
		data.recordHistoryEntries = {
			edges: [
				{
					cursor: '1',
					node: {
						id: 9876,
						medal: 3,
						time: 42.321,
						dateCreated: '2026-10-01T10:00:00Z',
						levelId: 9001,
						levelXxHash: 'fixture-hydration-level',
						levelName: 'Score fixture track',
						levelPosition: 1000,
						userId: author.id,
						userSteamId: author.steamId,
						userName: author.steamName,
						contributionRank: 4,
						levelPoints: 100,
						levelDecayedPoints: 75,
						playerDecayedPoints: 30,
						hasContribution: true,
						isPersonalBest: true,
						isWorldRecord: true,
					},
				},
			],
		}
	}
	if (query.includes('query ZC_MyRecordCount(')) data.records = { totalCount: 1 }
	const card = {
		...level,
		worldRecordGlobal: { record: { id: 9876, time: 42.321, medal: 3 }, user: author },
	}
	const isTournamentIndex = query.includes('query ZC_TrackTournamentIndex(')
	const type = variables.type
	const format = type === 2 ? 'Day' : type === 0 ? 'Week' : 'Month'
	const currentSlug = type === 2 ? '2026-12-04' : type === 0 ? '2026-w49' : '2026-12'
	const pastSlug = type === 2 ? '2026-11-11' : type === 0 ? '2026-w01' : '2026-01'
	if (
		type !== undefined &&
		(isTournamentIndex ||
			query.includes('query ZC_TrackTournamentDetail(') ||
			query.includes('query ZC_TournamentSeasonLevels('))
	) {
		const now = Date.now()
		const user = { ...author, steamName: `SSR ${format} Racer` }
		const standing = {
			userId: author.id,
			user,
			rank: 1,
			points: 100,
			recordId: 9876,
			tournamentId: 3,
			time: 42.321,
			record: { id: 9876, medal: 3, dateCreated: new Date(now - 30_000).toISOString() },
		}
		const tournament = {
			id: 3,
			type,
			slug: currentSlug,
			startAt: new Date(now - 3_600_000).toISOString(),
			endAt: new Date(now + 3_600_000).toISOString(),
			finalizedAt: null,
			level: {
				...level,
				levelItems: {
					nodes: [{ name: type === 2 ? 'Fixture Track' : `SSR ${format} Track` }],
				},
			},
			trackTournamentResults: { totalCount: 1, nodes: [standing] },
			leaderboard: { totalCount: 1, edges: [{ cursor: '1', node: standing }] },
		}
		const past = {
			...tournament,
			slug: pastSlug,
			startAt: new Date(now - 7_200_000).toISOString(),
			endAt: new Date(now - 3_600_000).toISOString(),
			finalizedAt: new Date(now - 3_600_000).toISOString(),
			level: { ...level, levelItems: { nodes: [{ name: `SSR ${format} Archive` }] } },
		}
		if (isTournamentIndex) {
			data.active = { nodes: [tournament] }
			data.history = { edges: [{ cursor: '1', node: past }] }
		} else if (query.includes('query ZC_TournamentSeasonLevels(')) {
			data.events = { nodes: [past] }
		} else if (variables.slug === currentSlug) {
			data.tournament = tournament
		}
	}
	if (query.includes('query ZC_TrackTournamentOverall(')) {
		data.period = { eligibleEventCount: 1 }
		data.standings = {
			nodes: [
				{
					userId: author.id,
					rank: 1,
					totalPoints: 123,
					eventsPlayed: 1,
					user: { ...author, steamName: `SSR ${format} Overall Racer` },
				},
			],
			totalCount: 1,
		}
	}
	if (query.includes('query ZC_LevelPointsHistory(')) {
		data.baseline = { nodes: [{ dateCreated: '2025-01-01', points: 12345 }] }
		data.history = {
			groupedAggregates: [
				{ keys: [new Date(Date.now() - 86400000).toISOString()], max: { points: 12346 } },
			],
		}
	}
	if (query.includes('query ZC_LevelPersonalBestRanks(') && variables.levelId === 9001) {
		data.fasterPersonalBests = { totalCount: 0 }
		data.visiblePersonalBestTimes = {
			groupedAggregates: [42, 43, 44].map((time) => ({
				keys: [String(time)],
				distinctCount: { id: 1 },
			})),
		}
	}
	const membership = variables.filter?.and?.find((item) => item.levelItems)?.levelItems?.some
		?.levelId?.equalTo
	if (
		query.includes('query ZC_Workshops(') &&
		(membership === undefined || membership === 9001)
	) {
		data.workshopItems = {
			nodes: [
				{
					workshopId: '3809417598',
					name: 'Fixture Workshop Pack',
					imageUrl: '',
					createdAt: '2026-10-01',
					updatedAt: '2026-10-02',
					fileSize: 2048,
					authorId: author.steamId,
					levelItems: { totalCount: 4 },
					author,
				},
			],
			totalCount: 1,
		}
	}
	if (query.includes('query ZC_SimilarLevels(')) {
		data.levels = {
			edges: [
				{
					node: {
						...card,
						xxHash: 'ssr-similar-track',
						levelItems: { nodes: [{ name: 'SSR Similar Track' }] },
					},
				},
			],
			totalCount: 1,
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
			levelItems: { totalCount: 4 },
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
						levelItems: {
							nodes: items.map((item) => ({
								...item,
								name: `${variables.prefix ?? 'A-'}01`,
							})),
						},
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
