import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { formatMetric } from '../../app/components/unsoaped/format'
import { presentUnsoaped } from '../../app/components/unsoaped/story-content'
import { storyChapters } from '../../app/components/unsoaped/story-schema'
import fixture from '../../shared/unsoaped/fixture.json'
import jsonSchema from '../../shared/unsoaped/fixture.schema.json'
import { fixtureSchema } from '../../shared/unsoaped/schema'

const { community, player } = presentUnsoaped(fixtureSchema.parse(fixture))

describe('Unsoaped fixture', () => {
	it('uses justMaki for the featured player routes', () => {
		expect(player.player.steamId).toBe('76561198050792757')
		expect(player.player.name).toBe('justMaki')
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
				.filter((id) => scope !== 'player' || id !== 'block-by-block')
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
		const levels = community.chapters
			.flatMap((chapter) => chapter.blocks)
			.find((block) => block.id === 'the-communitys-favourite-tracks')
		expect(levels?.type === 'stats' && levels.metrics).toHaveLength(1)
	})

	it('omits creator content for a player without publications', () => {
		const chapters = storyChapters({
			...player,
			player: { ...player.player, eligiblePublications: 0 },
		})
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
		const awards = blocks.filter(({ type }) => type === 'award')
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

	it('shows block ID placement ranks, diversity, rarest ID and track sizes', () => {
		const blocks = community.chapters.find(({ id }) => id === 'building')?.blocks
		const usage = blocks?.find(({ id }) => id === 'big-and-small')
		expect(
			usage?.type === 'ranking' &&
				usage.ranking.map(({ name, result }) => [name, result.value]),
		).toEqual([
			['Block #106', 93411],
			['Block #44', 90213],
			['Block #47', 89297],
		])
		expect(usage?.type === 'ranking' && usage.metrics?.map(({ value }) => value)).toEqual([
			47.85, 2211, 66, 1, 85,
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
	})

	it('attaches thumbnails to every sourced level reference', () => {
		for (const story of [community, player]) {
			for (const block of story.chapters.flatMap(({ blocks }) => blocks)) {
				const metrics = 'metrics' in block ? (block.metrics ?? []) : []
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

	it('preserves zeroes, millisecond precision and award placements', () => {
		expect(formatMetric({ label: 'Braking', unit: 'seconds', value: 0 })).toBe('0 s')
		expect(formatMetric({ label: 'Braking', unit: 'seconds', value: 15_594.1 })).toBe('4.33 h')
		expect(formatMetric({ label: 'Time', unit: 'seconds', value: 604_800 })).toBe('7 d')
		expect(formatMetric({ label: 'Time', unit: 'hours', value: 0.08 })).toBe('4.8 min')
		expect(formatMetric({ label: 'Time', unit: 'seconds', value: 2_592_000 })).toBe('1 mo')
		expect(formatMetric({ label: 'Run time', unit: 'milliseconds', value: 31482 })).toBe(
			'31.482 s',
		)
		const awards = community.chapters
			.flatMap((chapter) => chapter.blocks)
			.filter((block) => block.type === 'award')
		expect(awards.length).toBeGreaterThan(0)
		expect(awards.find((award) => award.id === 'the-record-machine')?.ranking[0]?.place).toBe(1)
	})
})
