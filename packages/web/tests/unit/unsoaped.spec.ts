import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { formatAwardMetric, formatMetric } from '../../app/components/unsoaped/format'
import { storyChapters } from '../../app/components/unsoaped/story-schema'
import fixture from '../../shared/unsoaped/fixture.json'
import jsonSchema from '../../shared/unsoaped/fixture.schema.json'
import { fixtureSchema } from '../../shared/unsoaped/schema'
import { presentUnsoaped } from '../unsoaped/fixture'
import { summarizeRooms } from '../unsoaped/lobby'

const { community, player } = presentUnsoaped(fixtureSchema.parse(fixture))

describe('Unsoaped fixture', () => {
	it('shows year in numbers without artwork', () => {
		for (const [story, id] of [
			[community, 'the-year-in-numbers'],
			[player, 'your-year-in-numbers'],
		] as const) {
			const blocks = story.chapters.flatMap((chapter) => chapter.blocks)
			const year = blocks.find((block) => block.id === id)
			expect(year?.type).toBe('stats')
			expect(year?.image).toBeUndefined()
		}
	})
	it('rounds award values separately from player percentiles', () => {
		const display = (value: number): string =>
			formatAwardMetric({ label: 'Top players', unit: 'percent', value }, true)
		expect([0.52, 0.04, 0.008, 0.083, 3.37, 100].map(display)).toEqual([
			'Top 0.5%',
			'Top 0.04%',
			'Top 0.008%',
			'Top 0.09%',
			'Top 3.4%',
			'Top 100%',
		])
		expect(formatAwardMetric({ label: 'Speed', unit: 'km/h', value: 228.94452 }, false)).toBe(
			'229 km/h',
		)
		expect(formatAwardMetric({ label: 'Turning', unit: 'percent', value: 47.7 }, false)).toBe(
			'48%',
		)
		expect(formatAwardMetric({ label: 'Time', unit: 'hours', value: 0.51 }, false)).toBe(
			'31 min',
		)
		expect(formatAwardMetric({ label: 'Time', unit: 'hours', value: 1.6 }, false)).toBe('2 hr')
	})
	it('keeps the award standings heading independent of the top award', () => {
		const chapter = storyChapters(player).find((c) => c.id === 'personality')
		expect(chapter?.title).toBe('Hall of Fame.')
		expect(
			player.chapters
				.flatMap((c) => c.blocks)
				.some((b) => b.id === 'your-award-trophy-cabinet'),
		).toBe(false)
	})
	it('orders each player award group by descending raw percentile without moving categories', () => {
		const original = player.chapters.find((c) => c.id === 'personality')?.blocks ?? []
		const cards = storyChapters(player).find((c) => c.id === 'personality')?.blocks ?? []
		expect(cards.map((card) => card.awardGroup)).toEqual(
			original.map((card) => card.awardGroup),
		)
		for (const group of new Set(cards.map((card) => card.awardGroup))) {
			const values = cards.flatMap((card) =>
				card.awardGroup === group && card.type === 'stats'
					? [Number(card.metrics[1]?.value)]
					: [],
			)
			expect(values.length).toBeGreaterThan(1)
			expect(values).toEqual([...values].sort((a, b) => b - a))
		}
	})
	it('matches the six surface podiums to player distances on completed runs', () => {
		const awards =
			community.chapters
				.find((c) => c.id === 'driving-awards')
				?.blocks.filter(
					(b) => b.type === 'award' && b.criteria.startsWith('Most distance covered on'),
				) ?? []
		const blocks = player.chapters.flatMap((c) => c.blocks)
		const surfaces = blocks.find((b) => b.id === 'your-favourite-surface')
		if (surfaces?.type !== 'chart') throw new Error('Missing surface distances')
		expect(awards.map((a) => a.title)).toEqual([
			'The Ice Skater',
			'The Mudslinger',
			'The Lumberjack',
			'The Groundskeeper',
			'The Dune Runner',
			'The Soap Surfer',
		])
		for (const award of awards) {
			if (award.type !== 'award') throw new Error(award.id)
			const point = surfaces.points.find(
				(p) =>
					award.criteria === `Most distance covered on ${p.label} (completed runs only)`,
			)
			expect(point).toBeDefined()
			expect(award.ranking.map((row) => row.result.unit)).toEqual(['km', 'km', 'km'])
			const standing = blocks.find((b) => b.id === `standing-${award.id}`)
			expect(standing?.type === 'stats' && standing.metrics[0]?.value).toBe(point?.value)
		}
	})
	it('pairs every visible community award with a player result and percentile', () => {
		const awards = community.chapters
			.flatMap((chapter) => chapter.blocks)
			.filter((block) => block.type === 'award')
		const results =
			player.chapters.find((chapter) => chapter.id === 'personality')?.blocks ?? []
		expect(results.map((block) => block.title)).toEqual(awards.map((award) => award.title))
		for (const award of awards) {
			const result = results.find((block) => block.id === `standing-${award.id}`)
			if (result?.type !== 'stats' || award.type !== 'award') throw new Error(award.id)
			expect(result.metrics).toHaveLength(2)
			expect(result.metrics[0]?.unit).toBe(award.ranking[0]?.result.unit)
			const podium = award.ranking.find((row) => row.to === `/user/${player.player.steamId}`)
			if (podium) expect(result.metrics[0]?.value).toBe(podium.result.value)
			expect(result.metrics[1]?.unit).toBe('percent')
			expect(result.metrics[1]?.value).toBeGreaterThan(0)
			expect(result.metrics[1]?.value).toBeLessThanOrEqual(100)
		}
	})
	it('uses justMaki for the featured player routes', () => {
		expect(player.player.steamId).toBe('76561198050792757')
		expect(player.player.name).toBe('justMaki')
	})
	it('groups GTR patches, skips unused versions and reconciles every record', () => {
		for (const [story, total, expected] of [
			[community, 1141839, 107503],
			[player, 10853, 1016],
		] as const) {
			const chart = story.chapters
				.flatMap((c) => c.blocks)
				.find((b) => b.id === 'gtr-versions')
			if (chart?.type !== 'chart') throw new Error('Missing version split')
			expect(chart.points.map((p) => p.label)).toEqual(
				[
					'0.40',
					'0.41',
					'1.0',
					'1.1',
					'1.2',
					'1.3',
					'1.4',
					'1.5',
					'1.6',
					'1.7',
					'1.8',
					'1.9',
					'1.10',
				].filter((label) => story.story === 'community' || label !== '1.8'),
			)
			expect(chart.points.find((p) => p.label === '1.9')?.value).toBe(expected)
			expect(chart.points.reduce((sum, p) => sum + p.value, 0)).toBe(total)
		}
	})
	it('reconciles community and player activity charts with the snapshot totals', () => {
		const communityBlocks = community.chapters.flatMap((chapter) => chapter.blocks)
		const playerBlocks = player.chapters.flatMap((chapter) => chapter.blocks)
		const months = communityBlocks.find((block) => block.id === 'a-year-that-never-stood-still')
		const playerMonths = playerBlocks.find((block) => block.id === 'your-busiest-month')
		expect(
			months?.type === 'chart' &&
				months.points.reduce((total, month) => total + month.value, 0),
		).toBe(fixture.community.values['the-year-in-numbers']?.[0])
		expect(
			playerMonths?.type === 'chart' &&
				playerMonths.points.reduce((total, month) => total + month.value, 0),
		).toBe(fixture.player.values['your-year-in-numbers']?.[0])
	})

	it('reconciles weekday totals, favourite levels and cumulative leaderboard ranks', () => {
		for (const [story, id, total] of [
			[community, 'records-by-weekday', 1115598],
			[player, 'your-busiest-day', 10308],
		] as const) {
			const chart = story.chapters.flatMap((c) => c.blocks).find((b) => b.id === id)
			if (chart?.type !== 'chart') throw new Error('Missing weekday activity')
			expect(chart.points.map((p) => p.label)).toEqual([
				'Mon',
				'Tue',
				'Wed',
				'Thu',
				'Fri',
				'Sat',
				'Sun',
			])
			expect(chart.points.reduce((sum, p) => sum + p.value, 0)).toBe(total)
		}
		const blocks = player.chapters.flatMap((c) => c.blocks)
		const levels = blocks.find((b) => b.id === 'your-favourite-track')
		expect(
			levels?.type === 'preview' && levels.items.map((i) => i.panels[0]?.metrics[0]?.value),
		).toEqual([56, 49, 43])
		const ranks = blocks.find((b) => b.id === 'your-world-record-collection')
		expect(ranks?.type === 'stats' && ranks.metrics.map((m) => m.value)).toEqual([
			492, 836, 1148, 1396,
		])
	})
	it('excludes ZeepCentraal rooms before counting hosts, activity, averages and maxima', () => {
		const room = { host: 'a', day: '2026-08-21', seconds: 600, levels: 2, players: 8 }
		const result = summarizeRooms(
			['2026-08-21', '2026-08-22'],
			[
				room,
				{ ...room, levels: 4, seconds: 1200 },
				{ ...room, day: '2026-08-20' },
				{ ...room, host: '76561198679467221', levels: 100, seconds: 99999, players: 100 },
			],
		)
		expect(result.hosts).toEqual([['a', 2]])
		expect(result.metrics.map((m) => m.value)).toEqual([2, 1, 8, 900, 3, 4])
		expect(result.points.map((p) => p.value)).toEqual([2, 0])
		const lobby = community.chapters
			.flatMap((c) => c.blocks)
			.find((b) => b.id === 'never-race-alone')
		if (lobby?.type !== 'chart') throw new Error('Missing lobby stats')
		expect(lobby.points).toHaveLength(108)
		expect(lobby.points.reduce((sum, p) => sum + p.value, 0)).toBe(2936)
		expect(lobby.ranking?.rows).toHaveLength(3)
	})
	it('matches the generated JSON Schema', () => {
		expect(z.toJSONSchema(fixtureSchema)).toEqual(jsonSchema)
		expect(fixtureSchema.safeParse({ ...fixture, extra: true }).success).toBe(false)
		expect(
			fixtureSchema.safeParse({
				...fixture,
				community: { ...fixture.community, values: { concept: ['Translated title'] } },
			}).success,
		).toBe(false)
	})

	it.each([
		['community', community],
		['player', player],
	] as const)('maps each displayed %s block to one unique anchor', (scope, document) => {
		const chapters = storyChapters(document)
		const blocks = chapters.flatMap((chapter) => chapter.blocks)
		expect(blocks.map((block) => block.id).sort()).toEqual(
			Object.keys(fixture[scope].values)
				.filter((id) => {
					if (scope !== 'player') return true
					// This fixture has medal counts but no Apex percentile or exclusivity.
					return id !== 'block-by-block' && id !== 'beyond-author-time'
				})
				.sort(),
		)
		const anchors = chapters.flatMap((chapter) => [
			chapter.id,
			`${chapter.id}-heading`,
			...chapter.blocks.map((block) => block.id),
		])
		expect(new Set(anchors).size).toBe(anchors.length)
	})

	it('groups player block count with level records and keeps community building totals', () => {
		const levels = player.chapters
			.flatMap((chapter) => chapter.blocks)
			.find((block) => block.id === 'you-built-it-they-raced-it')
		expect(levels?.type === 'stats' && levels.metrics.slice(-2)).toMatchObject([
			{ label: 'Records on your levels', value: 75062 },
			{ label: 'Blocks placed', value: fixture.player.values['block-by-block'][0] },
		])
		expect(
			community.chapters
				.flatMap((chapter) => chapter.blocks)
				.some((block) => block.id === 'block-by-block'),
		).toBe(true)
	})

	it('omits unsourced and removed blocks', () => {
		const blocks = player.chapters.flatMap((chapter) => chapter.blocks)
		expect(blocks.some((block) => block.id === 'your-year-on-year-growth')).toBe(false)
		expect(blocks.some((block) => block.id === 'your-racing-calendar')).toBe(false)
	})

	it('ranks up to six distinct levels per highlight, including replay links and checkpoint totals', () => {
		const highlights = [...community.chapters, ...player.chapters]
			.flatMap((c) => c.blocks)
			.filter((b) => b.type === 'preview' && b.ranked)
		expect(highlights).toHaveLength(8)
		for (const block of highlights) {
			if (block.type !== 'preview') throw new Error('Missing preview')
			expect(block.items).toHaveLength(block.id === 'your-highest-rated-creation' ? 4 : 3)
			expect(new Set(block.items.map((item) => item.to)).size).toBe(block.items.length)
			if (block.kind === 'ghosts')
				for (const item of block.items) expect(item.live).toMatch(/^\/record\/\d+$/)
			if (block.id === 'checkpoint-to-checkpoint')
				expect(block.metrics?.map((m) => m.value)).toEqual([21889, 6.724731182795699])
		}
	})
	it('shows whole percentage ratings with neutral votes at the midpoint', () => {
		const snapshot = fixtureSchema.parse(fixture)
		const id = 'your-highest-rated-creation'
		const values = snapshot.player.values[id] ?? []
		snapshot.player.values[id] = [
			values[0] ?? null,
			0,
			0,
			0,
			0,
			1,
			values[6] ?? null,
			0,
			0,
			1,
			0,
			0,
			values[12] ?? null,
			1,
			0,
			0,
			0,
			0,
		]
		const block = presentUnsoaped(snapshot)
			.player.chapters.flatMap((ch) => ch.blocks)
			.find((b) => b.id === id)
		if (block?.type !== 'preview') throw new Error('Missing ratings')
		expect(
			block.items.map((item) => {
				const rating = item.panels[0]?.metrics[0]
				return rating && [formatMetric(rating), rating.label]
			}),
		).toEqual([
			['100%', 'Rating'],
			['50%', 'Rating'],
			['0%', 'Rating'],
		])
	})
	it('averages all five vote values and breaks ties by vote count', () => {
		const snapshot = fixtureSchema.parse(fixture)
		const id = 'your-highest-rated-creation'
		const [first, , , , , , second, , , , , , third] = fixture.player.values[id]
		if (!first || !second || !third) throw new Error('Missing level IDs')
		snapshot.player.values[id] = [
			first,
			1,
			2,
			3,
			4,
			5,
			second,
			0,
			0,
			1,
			2,
			0,
			third,
			0,
			0,
			1,
			0,
			3,
		]
		const block = presentUnsoaped(snapshot)
			.player.chapters.flatMap((ch) => ch.blocks)
			.find((b) => b.id === id)
		if (block?.type !== 'preview') throw new Error('Missing ratings')
		expect(block.items.map((item) => item.panels[0]?.metrics.map((m) => m.value))).toEqual([
			[88, 4],
			[67, 15],
			[67, 3],
		])
	})
	it('omits creator content for a player without publications', () => {
		const hasArchitect = (chapters: typeof player.chapters): boolean =>
			chapters.some((c) => c.blocks.some((b) => b.id === 'standing-the-architect'))
		expect(hasArchitect(storyChapters(player))).toBe(true)
		const chapters = storyChapters({
			...player,
			player: { ...player.player, eligiblePublications: 0 },
		})
		expect(hasArchitect(chapters)).toBe(false)
		expect(chapters.some((chapter) => chapter.creatorOnly)).toBe(false)
		expect(
			chapters.flatMap((chapter) => chapter.blocks).map((block) => block.concept),
		).not.toContain(86)
		expect(
			chapters.flatMap((chapter) => chapter.blocks).map((block) => block.concept),
		).not.toContain(90)
	})

	it('keeps streak dates, rounded values and comparison links with the source data', () => {
		const blocks = player.chapters.flatMap(({ blocks }) => blocks)
		const streak = blocks.find(({ id }) => id === 'your-racing-streak')
		if (streak?.type !== 'stats') throw new Error('Missing activity data')
		const range = streak.metrics.find(({ unit }) => unit === 'date-range')
		expect(range?.value).toEqual(['2026-06-23', '2026-07-08'])
		expect(streak.metrics[0]?.value).toBe(16)

		const improvement = blocks.find(({ id }) => id === 'your-biggest-improvement')
		expect(improvement).toMatchObject({
			metrics: [
				{ to: '/level/6689444FAA64818A3F1AC523A8CF2D12' },
				{ value: 134108 },
				{ to: '/record/3776964' },
				{ to: '/record/3787866' },
			],
		})
		for (const block of blocks) {
			if (!('metrics' in block)) continue
			for (const metric of block.metrics ?? []) {
				if (metric.unit === 'km' || metric.label === 'Average place') {
					expect(Number.isInteger(metric.value)).toBe(true)
				}
			}
		}
	})

	it('uses cumulative medals and shows three award players with shared places', () => {
		const blocks = community.chapters.flatMap(({ blocks }) => blocks)
		const medals = blocks.find(({ id }) => id === 'a-mountain-of-medals')
		expect(medals).toMatchObject({
			type: 'chart',
			style: 'funnel',
			points: [
				{ label: 'Bronze', value: 231714 },
				{ label: 'Silver', value: 222879 },
				{ label: 'Gold', value: 197064 },
				{ label: 'Author', value: 95840 },
				{ label: 'Expert', value: 38176 },
				{ label: 'Apex', value: 7758 },
			],
		})
		const awards = blocks.filter((block) => block.type === 'award')
		expect(awards.every(({ ranking }) => ranking.length === 3)).toBe(true)
		const speed = awards.find(({ id }) => id === 'the-speed-demon')
		expect(speed?.ranking[0]?.to).toBe('/user/76561198049803270')
		const monthly = awards.find(({ id }) => id === 'the-monthly-champion')
		expect(monthly?.ranking.map(({ place }) => place)).toEqual([1, 2, 2])
		const apex = awards.find(({ id }) => id === 'in-a-league-of-their-own-award')
		expect(apex?.ranking.map(({ name, result }) => [name, result.value])).toEqual([
			['justMaki', 14],
			['microways', 6],
			['Kernkob', 5],
		])
	})

	it('shows six most used blocks, diversity and track sizes without rarest IDs', () => {
		const blocks = community.chapters.find(({ id }) => id === 'building')?.blocks
		const usage = blocks?.find(({ id }) => id === 'big-and-small')
		expect(
			usage?.type === 'ranking' &&
				usage.ranking.map(({ name, result }) => [name, result.value]),
		).toEqual([
			['Block Squares (Block #106)', 93411],
			['Pine Tree 2 (Block #44)', 90213],
			['Normal Tree (Block #47)', 89297],
			['Grass Squares (Block #98)', 76654],
			['Block Wedge (Block #100)', 66128],
			['Block Rectangles (Block #107)', 52740],
		])
		expect(usage?.type === 'ranking' && usage.metrics?.map(({ value }) => value)).toEqual([
			47.85, 2211,
		])
		const personal = player.chapters
			.find((c) => c.id === 'building')
			?.blocks.find((b) => b.id === 'your-favourite-block')
		expect(personal?.type === 'ranking' && personal.ranking.map((row) => row.blockId)).toEqual([
			100, 106, 101, 107, 98, 44,
		])
		const sizes = blocks?.find(({ id }) => id === 'track-size-extremes')
		expect(
			sizes?.type === 'preview' &&
				sizes.items.map(({ panels }) => panels[0]?.metrics[0]?.value),
		).toEqual([34464, 2])
	})

	it('includes neutral votes and ranks levels by positive vote counts', () => {
		const votes = community.chapters
			.flatMap(({ blocks }) => blocks)
			.find(({ id }) => id === 'the-builders-felt-the-love')
		if (votes?.type !== 'chart') throw new Error('Missing vote distribution')
		expect(votes.points.find(({ label }) => label === '0')?.value).toBe(794)
		expect(votes.metrics?.[0]?.value).toBe(
			votes.points.reduce((sum, { value }) => sum + value, 0),
		)
		expect(
			votes.ranking?.rows.map(({ name, place, result }) => [name, place, result.value]),
		).toEqual([
			['ZSL - Mixingshade', 1, 18],
			['Bluenthall', 2, 17],
			['ZSL - Rockcé', 2, 17],
		])
	})

	it('uses the player vote distribution to calculate total votes and positive share', () => {
		const votes = player.chapters.find(({ id }) => id === 'voting')?.blocks
		expect(votes?.some(({ id }) => id === 'supporting-the-builders')).toBe(false)
		const chart = votes?.find(({ id }) => id === 'your-voting-fingerprint')
		if (chart?.type !== 'chart') throw new Error('Missing player vote distribution')
		expect(chart.style).toBe('ratings')
		expect(chart.points.map(({ value }) => value)).toEqual([10, 7, 2, 8, 12])
		expect(chart.metrics?.[0]?.value).toBe(39)
		expect(chart.metrics?.[1]?.value).toBeCloseTo(51.282051)
		const rankings = votes?.flatMap((block) =>
			block.type === 'ranking' ? [block.ranking] : [],
		)
		expect(rankings?.map((rows) => rows.map((row) => row.result.value))).toEqual([
			[5, 3, 2],
			[7, 6, 4],
		])
		expect(rankings?.[0]?.[0]?.to).toBe(rankings?.[1]?.[1]?.to)
	})

	it('attaches thumbnails to every sourced level reference', () => {
		for (const story of [community, player]) {
			for (const block of story.chapters.flatMap(({ blocks }) => blocks)) {
				const metrics = 'metrics' in block ? [...(block.metrics ?? [])] : []
				if (block.type === 'preview') {
					for (const item of block.items) {
						if (item.to?.startsWith('/level/'))
							expect(item.image).toMatch(/^https:\/\//)
						metrics.push(
							...item.panels.flatMap(({ metrics: panelMetrics }) => panelMetrics),
						)
					}
				}
				if (block.type === 'ranking' || block.type === 'award') {
					for (const row of block.ranking) {
						if (row.to?.startsWith('/level/')) expect(row.image).toMatch(/^https:\/\//)
					}
				}
				if (block.type === 'chart') {
					for (const row of block.ranking?.rows ?? []) {
						if (row.to?.startsWith('/level/')) expect(row.image).toMatch(/^https:\/\//)
					}
				}
				for (const metric of metrics) {
					if ('to' in metric && metric.to?.startsWith('/level/')) {
						expect('image' in metric && metric.image).toMatch(/^https:\/\//)
					}
				}
			}
		}
	})

	it('preserves zeroes and award placements and rounds durations', () => {
		expect(formatMetric({ label: 'Braking', unit: 'seconds', value: 0 })).toBe('0 s')
		expect(formatMetric({ label: 'Braking', unit: 'seconds', value: 15_594.1 })).toBe('4.33 hr')
		expect(formatMetric({ label: 'Time', unit: 'seconds', value: 604_800 })).toBe('7 d')
		expect(formatMetric({ label: 'Time', unit: 'hours', value: 0.08 })).toBe('4.8 min')
		expect(formatMetric({ label: 'Time', unit: 'seconds', value: 2_592_000 })).toBe('1 mo')
		expect(formatMetric({ label: 'Run time', unit: 'milliseconds', value: 31482 })).toBe(
			'31.48 s',
		)
		const awards = community.chapters
			.flatMap((chapter) => chapter.blocks)
			.filter((block) => block.type === 'award')
		expect(awards.length).toBeGreaterThan(0)
		expect(awards.find((award) => award.id === 'the-record-machine')?.ranking[0]?.place).toBe(1)
	})
})
