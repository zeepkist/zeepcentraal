import { unsoapedSnapshot } from '../../../shared/unsoaped/data'
import type { UnsoapedSnapshot } from '../../../shared/unsoaped/schema'
import { featuredTracks } from './featured-tracks'
import { formatMetric } from './format'
import { lobbyActivity } from './lobby-activity'
import entityNames from './snapshot-entities.json'
import thumbnails from './snapshot-thumbnails.json'
import {
	storyViewSchema,
	type UnsoapedBlock,
	type UnsoapedChapter,
	type UnsoapedMetric,
} from './story-schema'

type Value = number | string | null
type MetricCopy = string | [label: string, unit: UnsoapedMetric['unit'], reference?: 'record']
type Block<T extends UnsoapedBlock['type']> = Extract<UnsoapedBlock, { type: T }>
type TopLevels = Pick<Block<'preview'>, 'id' | 'concept' | 'title' | 'description'> & {
	type: 'top-levels'
	by: 'Personal records' | 'Records' | 'Unique racers' | 'Checkpoints' | 'Rating' | 'Level points'
}
type BlockCopy =
	| TopLevels
	| (Omit<Block<'stats'> | Block<'comparison'> | Block<'summary'>, 'metrics'> & {
			metrics: MetricCopy[]
	  })
	| (Omit<Block<'chart'>, 'points' | 'metrics' | 'ranking'> & {
			points: string[]
			metrics?: MetricCopy[]
			ranking?: { title: string; description?: string; results: MetricCopy[] }
	  })
	| (Omit<Block<'ranking'>, 'ranking' | 'metrics'> & {
			ranking: MetricCopy[]
			metrics?: MetricCopy[]
	  })
	| (Omit<Block<'award'>, 'ranking'> & { ranking: MetricCopy[] })
	| (Omit<Block<'preview'>, 'items' | 'playlist' | 'replay'> & {
			items: { panels: { label: string; metrics: MetricCopy[] }[]; live?: string }[]
			playlist?: number
	  })
type ChapterCopy = Omit<UnsoapedChapter, 'blocks'> & { blocks: BlockCopy[] }

const blockPlacements: MetricCopy[] = Array.from({ length: 6 }, () => 'Placements' as const)
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const voteLabels = ['--', '-', '0', '+', '++']

function entity(value: Value | undefined) {
	return typeof value === 'string' ? (entityNames as Record<string, string>)[value] : undefined
}

function thumbnail(id: Value | undefined) {
	return typeof id === 'string' ? (thumbnails as Record<string, string>)[id] : undefined
}

function entityLink(id: Value | undefined) {
	if (typeof id !== 'string') return undefined
	if (/^[0-9a-f]{32}$/.test(id)) return `/level/${id.toUpperCase()}`
	if (/^[0-9]{17}$/.test(id)) return `/user/${id}`
}

function recordLink(id: Value | undefined) {
	return typeof id === 'number' && id > 0 ? `/record/${id}` : undefined
}

function playlistLevel(id: Value | undefined) {
	const track = featuredTracks.find(({ workshopId }) => workshopId === id)
	if (!track) throw new Error(`Unknown Unsoaped playlist item: ${id}`)
	return { UID: track.uid, Name: track.name, Author: track.author, WorkshopID: track.workshopId }
}

function topLevels(
	{ by, id, concept, title, description }: TopLevels,
	values: Value[],
): Block<'preview'> {
	const runs = by === 'Level points'
	const metrics: UnsoapedMetric[] = []
	let index = 0
	if (by === 'Checkpoints') {
		const total = values[index++]
		const average = values[index++]
		if (typeof total === 'number')
			metrics.push({ label: 'Checkpoints', unit: 'count', value: total })
		if (typeof average === 'number')
			metrics.push({ label: 'Average per level', unit: 'ratio', value: average })
	}

	const candidates: { score: number; tie: number; item: Block<'preview'>['items'][number] }[] = []
	while (index < values.length) {
		const key = values[index++]
		const name = entity(key)
		const to = entityLink(key)
		const stats: UnsoapedMetric[] = []
		let live: string | undefined
		let score: number
		let tie = 0
		if (by === 'Rating') {
			// Vote counts are stored in order from -2 through +2.
			const votes = values.slice(index, index + 5)
			index += 5
			if (
				votes.length !== 5 ||
				!votes.every(
					(n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0,
				)
			)
				continue
			tie = votes.reduce((sum, n) => sum + n, 0)
			if (!tie) continue
			score = votes.reduce((sum, n, i) => sum + n * (i - 2), 0) / tie
			stats.push(
				{ label: 'Rating', unit: 'percent', value: Math.round((score + 2) * 25) },
				{ label: 'Votes', unit: 'count', value: tie },
			)
		} else {
			if (runs) {
				const time = values[index++]
				live = recordLink(values[index++])
				if (!live || typeof time !== 'number') {
					index++
					continue
				}
				tie = time
				stats.push({ label: 'Run time', unit: 'milliseconds', value: time })
			}
			const count = values[index++]
			if (typeof count !== 'number') {
				if (by === 'Personal records') index += 2
				continue
			}
			score = count
			stats.push({
				label: by === 'Personal records' ? 'Records' : by,
				unit: 'count',
				value: score,
			})
			if (by === 'Personal records') {
				const time = values[index++]
				const record = recordLink(values[index++])
				if (typeof time === 'number')
					stats.push({
						label: 'Best time',
						unit: 'milliseconds',
						value: time,
						to: record,
					})
			}
		}
		if (!name || !to?.startsWith('/level/')) continue
		candidates.push({
			score,
			tie,
			item: {
				title: name,
				to,
				image: thumbnail(key),
				live,
				panels: [{ label: by, metrics: stats }],
			},
		})
	}
	candidates.sort((a, b) => b.score - a.score || b.tie - a.tie)
	const items: Block<'preview'>['items'] = []
	for (const { item } of candidates) {
		if (!items.some((existing) => existing.to === item.to)) items.push(item)
		if (items.length === 3) break
	}
	return {
		id,
		concept,
		title,
		description,
		type: 'preview',
		kind: runs ? 'ghosts' : 'tracks',
		ranked: true,
		items,
		metrics: metrics.length ? metrics : undefined,
	}
}

function presentBlock(copy: BlockCopy, values: Value[], through: string) {
	if (copy.type === 'top-levels') return topLevels(copy, values)
	let index = 0
	const read = () => values[index++]
	const metric = (definition: MetricCopy): UnsoapedMetric[] => {
		const [label, unit, reference] =
			typeof definition === 'string' ? ([definition, 'count'] as const) : definition
		const raw = read()
		const to = reference === 'record' ? recordLink(read()) : undefined
		if (unit === 'date-range') {
			const end = read()
			return typeof raw === 'string' && typeof end === 'string'
				? [{ label, unit, value: [raw, end] }]
				: []
		}
		if (unit === 'text') {
			const value = entity(raw)
			return value ? [{ label, unit, value, to: entityLink(raw), image: thumbnail(raw) }] : []
		}
		if (unit === 'date') return typeof raw === 'string' ? [{ label, unit, value: raw }] : []
		return typeof raw === 'number' ? [{ label, unit, value: raw, to }] : []
	}
	const rankingRows = (definitions: MetricCopy[]) =>
		definitions.flatMap((definition) => {
			const id = read()
			const name =
				typeof id === 'number'
					? formatMetric({ label: '', unit: 'block-id', value: id })
					: entity(id)
			const place = read()
			const [result] = metric(definition)
			return name && place && result
				? [
						{
							name,
							place,
							result,
							to: entityLink(id),
							image: thumbnail(id),
							blockId: typeof id === 'number' ? id : undefined,
						},
					]
				: []
		})

	switch (copy.type) {
		case 'chart': {
			if (copy.style === 'calendar') return lobbyActivity(copy, values, through, entity)
			const points = copy.points.flatMap((label) => {
				const value = read()
				return typeof value === 'number' ? [{ label, value }] : []
			})
			const metrics = copy.metrics?.flatMap(metric) ?? []
			if (copy.style === 'ratings') {
				const total = points.reduce((sum, { value }) => sum + value, 0)
				const positive = points.reduce(
					(sum, { label, value }) =>
						label === '+' || label === '++' ? sum + value : sum,
					0,
				)
				metrics.push({ label: 'Votes cast', unit: 'count', value: total })
				if (total > 0) {
					metrics.push({
						label: 'Positive share of all votes',
						unit: 'percent',
						value: (100 * positive) / total,
					})
				}
			}
			return {
				...copy,
				points:
					copy.style === 'funnel'
						? points.map((point, index) => ({
								...point,
								value: points
									.slice(index)
									.reduce((sum, tier) => sum + tier.value, 0),
							}))
						: points,
				metrics: metrics.length ? metrics : undefined,
				ranking: copy.ranking && {
					title: copy.ranking.title,
					description: copy.ranking.description,
					rows: rankingRows(copy.ranking.results),
				},
			}
		}
		case 'ranking':
		case 'award': {
			const definitions = [...copy.ranking]
			if (copy.type === 'award' && values.length >= 9 && definitions.length === 2) {
				const third = definitions[1]
				if (third) definitions.push(third)
			}
			const ranking = rankingRows(definitions)
			return copy.type === 'award'
				? { ...copy, ranking }
				: { ...copy, ranking, metrics: copy.metrics?.flatMap(metric) }
		}
		case 'preview': {
			const items = copy.items.map((item) => {
				const id = read()
				const panels = item.panels.flatMap((panel) => {
					const metrics = panel.metrics.flatMap(metric)
					return metrics.length ? [{ ...panel, metrics }] : []
				})
				const to = entityLink(id)
				const replay = panels
					.flatMap((panel) => panel.metrics)
					.find((metric) => 'to' in metric && metric.to?.startsWith('/record/'))
				const live =
					copy.kind === 'ghosts' && replay && 'to' in replay
						? replay.to
						: copy.kind === 'tracks'
							? to
							: item.live
				const image = thumbnail(id)
				return { title: entity(id), panels, live, to, image }
			})
			const playlist =
				copy.playlist && Array.from({ length: copy.playlist }, () => playlistLevel(read()))
			return { ...copy, items, playlist }
		}
		default:
			return { ...copy, metrics: copy.metrics.flatMap(metric) }
	}
}

function chapters(copy: ChapterCopy[], { values, through }: UnsoapedSnapshot['community']) {
	return copy.flatMap((chapter) => {
		const blocks = chapter.blocks.flatMap((block) => {
			const raw = values[block.id === 'adventure-awaits' ? 'a-mountain-of-medals' : block.id]
			if (!raw) return []
			const source =
				block.id === 'you-built-it-they-raced-it'
					? [...raw, values['block-by-block']?.[0] ?? null]
					: raw
			const result = presentBlock(block, source, through)
			return result.type === 'preview' && !result.items.length ? [] : [result]
		})
		return blocks.length ? [{ ...chapter, blocks }] : []
	})
}

const communityCopy = [
	{
		id: 'racing',
		title: 'Gravity was busy.',
		intro: 'The community’s year on the track since January.',
		theme: 'violet',
		art: 'track',
		pinned: true,
		blocks: [
			{
				id: 'the-year-in-numbers',
				concept: 1,
				title: 'The Year in Numbers',
				type: 'stats',
				metrics: ['Records', 'Active players', 'Levels played', 'Workshop uploads'],
			},
			{
				id: 'a-growing-community',
				concept: 2,
				title: 'A Growing Community',
				type: 'stats',
				metrics: ['New players', 'Returning players', ['Player growth', 'percent']],
			},
			{
				id: 'every-millisecond-counts',
				concept: 3,
				title: 'Every Millisecond Counts',
				type: 'stats',
				metrics: ['Personal Bests', 'World Records', ['Time saved', 'milliseconds']],
			},
			{
				id: 'a-year-of-racing',
				concept: 4,
				title: 'A Year of Racing',
				type: 'stats',
				metrics: [
					['Racing time', 'years'],
					['Distance', 'km'],
				],
			},
			{
				id: 'around-the-world',
				concept: 5,
				title: 'Around the World',
				type: 'stats',
				metrics: [
					['Laps around Earth', 'ratio'],
					['Moon trips', 'ratio'],
				],
			},
			{
				id: 'a-year-that-never-stood-still',
				concept: 6,
				title: 'A Year That Never Stood Still',
				type: 'chart',
				style: 'months',
				unit: 'count',
				points: [
					'Jan',
					'Feb',
					'Mar',
					'Apr',
					'May',
					'Jun',
					'Jul',
					'Aug',
					'Sep',
					'Oct',
					'Nov',
					'Dec',
				],
				metrics: [['Busiest month', 'text'], ['Busiest day', 'date'], 'Active days'],
			},
			{
				id: 'records-by-weekday',
				concept: 7,
				title: 'Records by Day of the Week',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: weekdays,
			},
			{
				id: 'never-race-alone',
				concept: 8,
				title: 'Never Race Alone',
				description:
					'Online rooms since 21 August 2026, excluding rooms hosted by ZeepCentraal.',
				type: 'chart',
				style: 'calendar',
				unit: 'count',
				points: [],
			},
		],
	},
	{
		id: 'telemetry',
		title: 'Four wheels optional.',
		intro: 'Where the wheels went and what everyone did behind them.',
		theme: 'ice',
		art: 'speed',
		blocks: [
			{
				id: 'every-kind-of-road',
				concept: 9,
				title: 'Every Kind of Road',
				type: 'chart',
				style: 'bars',
				unit: 'km',
				points: ['Tarmac', 'Grass', 'Sand', 'Ice', 'Soap', 'Wood', 'Mud'],
				metrics: [
					['Most driven', 'text'],
					['Rarest driven', 'text'],
				],
			},
			{
				id: 'the-sound-of-zeepkist',
				concept: 10,
				title: 'The Sound of Zeepkist',
				type: 'stats',
				metrics: ['Horn presses', ['Honking', 'hours'], ['Presses per run', 'ratio']],
			},
			{
				id: 'putting-on-the-brakes',
				concept: 11,
				title: 'Putting on the Brakes',
				type: 'stats',
				metrics: ['Brake presses', ['Braking', 'hours'], 'Brake-free runs'],
			},
			{
				id: 'left-or-right',
				concept: 12,
				title: 'Left or Right?',
				type: 'stats',
				metrics: [
					['Steering left', 'hours'],
					['Steering right', 'hours'],
					['Driving straight', 'hours'],
				],
			},
			{
				id: 'gravity-had-other-plans',
				concept: 13,
				title: 'Gravity Had Other Plans',
				type: 'chart',
				style: 'wheels',
				unit: 'seconds',
				points: ['Airborne', 'One wheel', 'Two wheels', 'Three wheels', 'Four wheels'],
			},
			{
				id: 'built-for-speed',
				concept: 14,
				title: 'Built for Speed',
				type: 'stats',
				metrics: [
					['Peak speed', 'km/h'],
					['Average speed', 'km/h'],
					['Fastest run', 'text'],
				],
			},
		],
	},
	{
		id: 'medals',
		title: 'Beyond Author Time.',
		intro: 'From first Bronze to a league of your own.',
		theme: 'lime',
		art: 'medals',
		blocks: [
			{
				id: 'a-mountain-of-medals',
				concept: 15,
				title: 'A Mountain of Medals',
				description: 'Medals earned on Personal Bests set in 2026.',
				type: 'chart',
				style: 'funnel',
				unit: 'count',
				points: ['Bronze', 'Silver', 'Gold', 'Author', 'Expert', 'Apex'],
			},
			{
				id: 'beyond-author-time',
				concept: 16,
				title: 'Beyond Author Time',
				type: 'stats',
				metrics: [
					'Expert tracks',
					'Apex tracks',
					'Expert racers',
					'Apex racers',
					'Expert medals',
					'Apex medals',
				],
			},
			{
				id: 'in-a-league-of-their-own',
				concept: 17,
				title: 'In a League of Their Own',
				type: 'ranking',
				ranking: [
					'Exclusive Apex medals',
					'Exclusive Apex medals',
					'Exclusive Apex medals',
				],
			},
			{
				id: 'the-elite-club',
				concept: 18,
				title: 'The Elite Club',
				type: 'stats',
				metrics: ['Top 10%', 'Top 5%', 'Top 1%', 'Top 0.5%', 'Top 0.1%', 'Top 0.05%'],
			},
			{
				id: 'adventure-awaits',
				concept: 19,
				title: 'Medals Earned',
				type: 'stats',
				metrics: [
					'Bronze medals',
					'Silver medals',
					'Gold medals',
					'Author medals',
					'Expert medals',
					'Apex medals',
				],
			},
		],
	},
	{
		id: 'workshop',
		title: 'Built by you.',
		intro: 'The tracks that kept the community rolling.',
		theme: 'pink',
		art: 'track',
		blocks: [
			{
				id: 'a-world-built-by-you',
				concept: 20,
				title: 'A World Built by You',
				description: 'Workshop releases with an available level.',
				type: 'stats',
				metrics: ['Workshop releases', 'Creators', 'First-time creators', 'Collaborations'],
			},
			{
				id: 'the-communitys-favourite-tracks',
				concept: 21,
				title: "The Community's Favourite Tracks",
				description: 'The levels raced by the most players in 2026.',
				type: 'top-levels',
				by: 'Unique racers',
			},
			{
				id: 'the-builders-felt-the-love',
				concept: 22,
				title: 'The Builders Felt the Love',
				type: 'chart',
				style: 'ratings',
				unit: 'count',
				points: voteLabels,
				ranking: {
					title: 'Highest Rated Levels',
					description: 'Ranked by combined positive and very positive votes.',
					results: ['Positive votes', 'Positive votes', 'Positive votes'],
				},
			},
			{
				id: 'the-people-behind-the-tracks',
				concept: 23,
				title: 'The People Behind the Tracks',
				type: 'stats',
				metrics: [
					['Most played creator', 'text'],
					'Unique racers reached',
					'Records on tracks',
					['Racing time generated', 'hours'],
				],
			},
		],
	},
	{
		id: 'building',
		title: 'Block by block.',
		intro: 'A closer look at the things creators put together.',
		theme: 'ice',
		art: 'blocks',
		pinned: true,
		blocks: [
			{
				id: 'block-by-block',
				concept: 24,
				title: 'Block by Block',
				description: 'One level with build metadata per Workshop item.',
				type: 'stats',
				metrics: ['Blocks placed', 'Average per level', 'Median per level'],
			},
			{
				id: 'big-and-small',
				concept: 25,
				title: 'Most Used Blocks',
				type: 'ranking',
				ranking: blockPlacements,
				metrics: ['Average unique blocks per level', 'Total unique blocks used'],
			},
			{
				id: 'track-size-extremes',
				concept: 25,
				title: 'Track Size Extremes',
				type: 'preview',
				kind: 'tracks',
				items: [
					{ panels: [{ label: 'Largest track', metrics: ['Blocks placed'] }] },
					{ panels: [{ label: 'Smallest track', metrics: ['Blocks placed'] }] },
				],
			},
			{
				id: 'the-communitys-toolbox',
				concept: 26,
				title: "The Community's Toolbox",
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['Straight road', 'Curved road', 'Support beam'],
				metrics: [
					['Most placed', 'text'],
					['Appears in most levels', 'text'],
				],
			},
			{
				id: 'the-forgotten-blocks',
				concept: 27,
				title: 'The Forgotten Blocks',
				type: 'stats',
				metrics: [['Rarest used', 'text'], 'Available but unused', 'Used once'],
			},
			{
				id: 'a-year-in-colour',
				concept: 28,
				title: 'A Year in Colour',
				type: 'chart',
				style: 'paints',
				unit: 'percent',
				points: [
					'Concrete',
					'Grass',
					'Asphalt',
					'Ice',
					'Orange',
					'Yellow',
					'Purple',
					'Other',
				],
				metrics: ['Unique paints'],
			},
			{
				id: 'perfect-combinations',
				concept: 29,
				title: 'Perfect Combinations',
				type: 'stats',
				metrics: [
					'Straight road + concrete',
					'Curved road + asphalt',
					'Support beam + purple',
				],
			},
			{
				id: 'creative-diversity',
				concept: 30,
				title: 'Creative Diversity',
				type: 'stats',
				metrics: [
					'Average block types',
					'Average paints',
					['Catalogue coverage', 'percent'],
					['Most diverse', 'text'],
				],
			},
			{
				id: 'checkpoint-to-checkpoint',
				concept: 31,
				title: 'Checkpoint to Checkpoint',
				description: 'The levels with the most checkpoints.',
				type: 'top-levels',
				by: 'Checkpoints',
			},
			{
				id: 'powered-by-logic',
				concept: 32,
				title: 'Powered by Logic',
				type: 'stats',
				metrics: [
					'Logic blocks',
					['Levels using logic', 'percent'],
					['Average on logic levels', 'ratio'],
					['Most complex', 'text'],
				],
			},
		],
	},
	{
		id: 'competitions',
		title: 'Down to the millisecond.',
		intro: 'Zeepkist Super League, tight finishes and winning tracks.',
		theme: 'orange',
		art: 'podium',
		blocks: [
			{
				id: 'the-big-stage',
				concept: 33,
				title: 'Zeepkist Super League',
				type: 'stats',
				metrics: ['Rounds', 'Unique competitors', 'Entries', 'Largest round'],
			},
			{
				id: 'super-league-champions',
				concept: 34,
				title: 'Super League Champions',
				type: 'ranking',
				ranking: ['Championship points', 'Championship points', 'Championship points'],
				metrics: [
					['Champion', 'text'],
					'Round wins',
					'Podiums',
					['Final round winner', 'text'],
				],
			},
			{
				id: 'level-contest-creations',
				concept: 35,
				title: 'Level Contest Creations',
				type: 'stats',
				metrics: ['Contests', 'Submissions', 'Participants', 'Collaborations', 'Votes'],
			},
			{
				id: 'award-winning-tracks',
				concept: 36,
				title: 'Award-Winning Tracks',
				type: 'stats',
				metrics: [
					['Track Layout', 'text'],
					['Decoration', 'text'],
					['Overall', 'text'],
				],
			},
			{
				id: 'track-of-the-day',
				concept: 37,
				title: 'Track of the Day',
				type: 'stats',
				metrics: ['Events', 'Racers', 'Entries', 'Winners', 'First-time winners'],
			},
			{
				id: 'track-of-the-week',
				concept: 38,
				title: 'Track of the Week',
				type: 'stats',
				metrics: ['Events', 'Racers', 'Entries', 'Winners', 'First-time winners'],
			},
			{
				id: 'track-of-the-month',
				concept: 39,
				title: 'Track of the Month',
				type: 'stats',
				metrics: ['Events', 'Racers', 'Entries', 'Winners', 'First-time winners'],
			},
			{
				id: 'down-to-the-millisecond',
				concept: 40,
				title: 'Down to the Millisecond',
				type: 'stats',
				metrics: [
					['Closest victory', 'milliseconds'],
					['Largest margin', 'milliseconds'],
					['Closest finish', 'text'],
				],
			},
		],
	},
	{
		id: 'racing-awards',
		title: 'Born to Race.',
		intro: 'Chasing records, breaking limits and leaving rivals behind.',
		theme: 'ink',
		art: 'podium',
		pinned: true,
		blocks: [
			{
				id: 'the-record-machine',
				concept: 41,
				title: 'The Run Factory',
				type: 'award',
				criteria: 'Most records submitted',
				ranking: ['Records', 'Records'],
			},
			{
				id: 'the-perfectionist',
				concept: 42,
				title: 'The Perfectionist',
				type: 'award',
				criteria: 'Most Personal Bests set',
				ranking: ['Personal Bests', 'Personal Bests'],
			},
			{
				id: 'the-world-record-hunter',
				concept: 43,
				title: 'The Record Hunter',
				type: 'award',
				criteria: 'Most World Records claimed',
				ranking: ['World Records', 'World Records'],
			},
			{
				id: 'the-grinder',
				concept: 44,
				title: 'The Grinder',
				type: 'award',
				criteria: 'Most records submitted on a single level',
				ranking: ['Runs on one level', 'Runs on one level'],
			},
			{
				id: 'the-explorer',
				concept: 45,
				title: 'The Explorer',
				type: 'award',
				criteria: 'Most unique levels played',
				ranking: ['Unique levels', 'Unique levels'],
			},
			{
				id: 'the-speed-demon',
				concept: 48,
				title: 'The Speed Demon',
				type: 'award',
				criteria: 'Highest average speed on a run',
				ranking: [
					['Average speed', 'km/h'],
					['Average speed', 'km/h'],
				],
			},
			{
				id: 'the-apex-predator',
				concept: 46,
				title: 'The Apex Predator',
				type: 'award',
				criteria: 'Most Apex medals claimed',
				ranking: ['Medals', 'Medals'],
			},
			{
				id: 'in-a-league-of-their-own-award',
				concept: 47,
				title: 'The Untouchable',
				type: 'award',
				criteria: 'So fast, nobody else could beat the Apex medal time',
				ranking: ['Levels', 'Levels'],
			},
			{
				id: 'the-marathon-racer',
				concept: 49,
				title: 'The Endurance King',
				type: 'award',
				criteria: 'Most time spent racing (completed runs only)',
				ranking: [
					['Racing time', 'hours'],
					['Racing time', 'hours'],
				],
			},
			{
				id: 'the-globetrotter',
				concept: 50,
				title: 'The Globetrotter',
				type: 'award',
				criteria: 'Most distance travelled (completed runs only)',
				ranking: [
					['Distance', 'km'],
					['Distance', 'km'],
				],
			},
		],
	},
	{
		id: 'driving-awards',
		title: 'Behind the Wheel.',
		intro: 'From questionable driving habits to gravity-defying feats.',
		theme: 'orange',
		art: 'speed',
		blocks: [
			{
				id: 'the-flying-dutchman',
				concept: 51,
				title: 'The Frequent Flyer',
				type: 'award',
				criteria: 'Most time with all four wheels off the ground (completed runs only)',
				ranking: [
					['Airborne time', 'hours'],
					['Airborne time', 'hours'],
				],
			},
			{
				id: 'the-horn-enthusiast',
				concept: 52,
				title: 'The Honk Meister',
				type: 'award',
				criteria: 'Most horn presses (completed runs only)',
				ranking: ['Horn presses', 'Horn presses'],
			},
			{
				id: 'the-brake-checker',
				concept: 53,
				title: 'The Brake Checker',
				type: 'award',
				criteria: 'Most brake presses (completed runs only)',
				ranking: ['Brake presses', 'Brake presses'],
			},
			{
				id: 'the-ice-skater',
				concept: 54,
				title: 'The Ice Skater',
				type: 'award',
				criteria: 'Most distance covered on Ice (completed runs only)',
				ranking: [
					['Distance on ice', 'km'],
					['Distance on ice', 'km'],
				],
			},
			{
				id: 'the-wheel-wizard',
				concept: 55,
				title: 'The Monokister',
				type: 'award',
				criteria: 'Most time spent on just one wheel (completed runs only)',
				ranking: [
					['One-wheel time', 'hours'],
					['One-wheel time', 'hours'],
				],
			},
			{
				id: 'the-left-turn-specialist',
				concept: 56,
				title: 'The Left Turn Legend',
				type: 'award',
				criteria:
					'Favoured left turns more than anyone else (Minimum 10 hours of steering inputs)',
				ranking: [
					['Turning left', 'percent'],
					['Turning left', 'percent'],
				],
			},
			{
				id: 'the-right-turn-specialist',
				concept: 57,
				title: 'The Right Turn Maestro',
				type: 'award',
				criteria:
					'Favoured right turns more than anyone else (Minimum 10 hours of steering inputs)',
				ranking: [
					['Turning right', 'percent'],
					['Turning right', 'percent'],
				],
			},
		],
	},
	{
		id: 'building-awards',
		title: 'Master Builders.',
		intro: 'Turning imagination into tracks, one block at a time.',
		theme: 'violet',
		art: 'blocks',
		blocks: [
			{
				id: 'the-architect',
				concept: 58,
				title: 'The Architect',
				type: 'award',
				criteria: 'Most Workshop items published',
				ranking: ['Workshop items', 'Workshop items'],
			},
			{
				id: 'the-master-builder',
				concept: 59,
				title: 'The Master Builder',
				type: 'award',
				criteria: 'Most blocks placed',
				ranking: ['Blocks', 'Blocks'],
			},
			{
				id: 'the-minimalist',
				concept: 60,
				title: 'The Minimalist',
				type: 'award',
				criteria:
					'highly rated creation with exceptionally few blocks. At least 25 votes and 90% approval.',
				ranking: ['Blocks', 'Blocks'],
			},
			{
				id: 'the-maximalist',
				concept: 61,
				title: 'The Maximalist',
				type: 'award',
				criteria: 'Most blocks placed in a single level',
				ranking: ['Blocks', 'Blocks'],
			},
			{
				id: 'the-inventor',
				concept: 64,
				title: 'The Block Connoisseur',
				type: 'award',
				criteria: 'Most unique number of blocks used',
				ranking: ['Distinct blocks', 'Distinct blocks'],
			},
			{
				id: 'the-rainbow',
				concept: 68,
				title: 'The Rainbow Architect',
				type: 'award',
				criteria: 'Most unique number of paints used in a single level',
				ranking: ['Distinct paints on one level', 'Distinct paints on one level'],
			},
			{
				id: 'the-colourist',
				concept: 62,
				title: 'The Palette Master',
				type: 'award',
				criteria: 'Most unique number of paints used',
				ranking: ['Distinct paints', 'Distinct paints'],
			},
			{
				id: 'the-engineer',
				concept: 63,
				title: 'The Engineer',
				type: 'award',
				criteria: 'Most logic blocks used',
				ranking: ['Logic blocks', 'Logic blocks'],
			},
			{
				id: 'the-crowd-pleaser',
				concept: 70,
				title: 'The Crowd Pleaser',
				type: 'award',
				criteria: 'Most positive votes received (+ and ++ combined)',
				ranking: ['Votes', 'Votes'],
			},
			{
				id: 'the-fan-favourite',
				concept: 71,
				title: 'The Fan Favourite',
				type: 'award',
				criteria: 'Most ++ votes received',
				ranking: ['Votes', 'Votes'],
			},
			{
				id: 'the-masterpiece',
				concept: 72,
				title: 'The Masterpiece',
				type: 'award',
				criteria: 'Highest rated level with at least 15 votes',
				ranking: [
					['Level rating', 'percent'],
					['Level rating', 'percent'],
				],
			},
		],
	},
	{
		id: 'community-awards',
		title: 'Community Legends',
		intro: 'The champions, regulars and supporters who keep Zeepkist rolling.',
		theme: 'ink',
		art: 'podium',
		blocks: [
			{
				id: 'the-daily-champion',
				concept: 73,
				title: 'The Daily Dominator',
				type: 'award',
				criteria: 'Most wins in Track of the Day',
				ranking: ['Wins', 'Wins'],
			},
			{
				id: 'the-weekly-champion',
				concept: 74,
				title: 'The Weekly Warrior',
				type: 'award',
				criteria: 'Most wins in Track of the Week',
				ranking: ['Wins', 'Wins'],
			},
			{
				id: 'the-monthly-champion',
				concept: 75,
				title: 'The Monthly Monarch',
				type: 'award',
				criteria: 'Most wins in Track of the Month',
				ranking: ['Wins', 'Wins'],
			},
			{
				id: 'the-league-champion',
				concept: 76,
				title: 'The Super League Superstar',
				type: 'award',
				criteria: 'Most wins in the Zeepkist Super League',
				ranking: ['Wins', 'Wins'],
			},
			{
				id: 'the-dedicated-competitor',
				concept: 78,
				title: 'The Grid Regular',
				type: 'award',
				criteria: 'Most tournaments entered (ZSL and Track of the Day/Week/Month)',
				ranking: ['Entries', 'Entries'],
			},
			{
				id: 'the-community-cheerleader',
				concept: 77,
				title: 'The Hype Machine',
				type: 'award',
				criteria: 'Most positive votes given (+ and ++ combined)',
				ranking: ['Votes', 'Votes'],
			},
		],
	},
	{
		id: 'explore',
		title: 'Take another run.',
		intro: 'Open the rankings, tracks and runs behind the year.',
		theme: 'ice',
		art: 'none',
		blocks: [
			{
				id: 'community-hall-of-fame',
				concept: 79,
				title: 'Community Hall of Fame',
				type: 'ranking',
				ranking: ['Awards won', 'Awards won', 'Awards won'],
				metrics: ['Award groups', 'Individual awards'],
			},
			{
				id: 'explore-the-years-tracks',
				concept: 80,
				title: "Explore the Year's Tracks",
				description: 'The three tracks with the most unique racers in 2026.',
				type: 'preview',
				kind: 'tracks',
				items: Array.from({ length: 3 }, () => ({
					panels: [{ label: 'Track snapshot', metrics: ['Unique racers', 'Records'] }],
				})),
				playlist: 6,
			},
			{
				id: 'explore-the-years-players',
				concept: 81,
				title: "Explore the Year's Players",
				type: 'preview',
				kind: 'players',
				items: [
					{
						panels: [
							{
								label: 'Profile',
								metrics: [['Skill rank', 'rank'], 'Levels played', 'World Records'],
							},
							{
								label: 'Comparison',
								metrics: [
									['Featured player rank', 'rank'],
									['Comparison player rank', 'rank'],
									'Skill point gap',
								],
							},
						],
					},
				],
			},
			{
				id: 'relive-the-competitions',
				concept: 82,
				title: 'Relive the Competitions',
				type: 'preview',
				kind: 'events',
				items: [
					{
						panels: [
							{ label: 'Results', metrics: ['Competitors', ['Winner', 'text']] },
							{
								label: 'Featured tracks',
								metrics: [
									['Final', 'text'],
									['Qualifier', 'text'],
								],
							},
							{
								label: 'Standings',
								metrics: [
									['Winner', 'text'],
									['Second', 'text'],
									['Third', 'text'],
								],
							},
						],
						live: '/super-league',
					},
				],
			},
			{
				id: 'relive-the-best-runs',
				concept: 83,
				title: 'Relive the Best Runs',
				description: 'The highest-scoring replay on each level. Longer runs break ties.',
				type: 'top-levels',
				by: 'Level points',
			},
		],
	},
	{
		id: 'recap',
		title: 'Keep rolling.',
		intro: 'The community results at a glance.',
		theme: 'lime',
		art: 'track',
		blocks: [
			{
				id: 'the-year-unsoaped',
				concept: 84,
				title: 'The Year, Unsoaped',
				type: 'summary',
				metrics: [
					'Records',
					'Racers',
					'Tracks played',
					'Workshop uploads',
					'Community awards',
				],
			},
		],
	},
] satisfies ChapterCopy[]

const playerCopy = [
	{
		id: 'racing',
		title: 'You kept rolling.',
		intro: 'From your first run to your favourite track.',
		theme: 'lime',
		art: 'track',
		pinned: true,
		blocks: [
			{
				id: 'your-year-in-numbers',
				concept: 1,
				title: 'Your Year in Numbers',
				type: 'stats',
				metrics: ['Records', 'Personal Bests', 'World Records', 'Tracks played'],
			},
			{
				id: 'your-first-race',
				concept: 2,
				title: 'Your First Race',
				type: 'stats',
				metrics: [
					['First run', 'date'],
					['Track', 'text'],
					['Time', 'milliseconds', 'record'],
				],
			},
			{
				id: 'your-final-race',
				concept: 3,
				title: 'Your Latest Race',
				type: 'stats',
				metrics: [
					['Last run', 'date'],
					['Track', 'text'],
					['Time', 'milliseconds', 'record'],
				],
			},
			{
				id: 'a-year-behind-the-wheel',
				concept: 4,
				title: 'A Year Behind the Wheel',
				type: 'stats',
				metrics: [['Racing time', 'hours'], 'Active days', 'Tracks played'],
			},
			{
				id: 'your-busiest-month',
				concept: 6,
				title: 'Your Busiest Month',
				type: 'chart',
				style: 'months',
				unit: 'count',
				points: [
					'Jan',
					'Feb',
					'Mar',
					'Apr',
					'May',
					'Jun',
					'Jul',
					'Aug',
					'Sep',
					'Oct',
					'Nov',
					'Dec',
				],
				metrics: [['Busiest month', 'text'], 'Records that month'],
			},
			{
				id: 'your-busiest-day',
				concept: 7,
				title: 'Your Busiest Day',
				description: 'Records by day of the week.',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: weekdays,
				metrics: [['Busiest day', 'date'], 'Records that day'],
			},
			{
				id: 'your-racing-streak',
				concept: 8,
				title: 'Your Racing Streak',
				type: 'stats',
				metrics: ['Longest streak days', ['Longest streak dates', 'date-range']],
			},
			{
				id: 'your-favourite-racing-day',
				concept: 9,
				title: 'Your Favourite Racing Day',
				type: 'stats',
				metrics: [['Favourite day', 'text'], 'Records that weekday'],
			},
			{
				id: 'your-favourite-track',
				concept: 10,
				title: 'Your Favourite Tracks',
				description: 'The three levels where you set the most records.',
				type: 'top-levels',
				by: 'Personal records',
			},
			{
				id: 'your-favourite-creator',
				concept: 12,
				title: 'Your Favourite Creator',
				type: 'stats',
				metrics: [['Creator', 'text'], 'Their levels played', 'Your runs on their levels'],
			},
			{
				id: 'your-year-on-year-growth',
				concept: 13,
				title: 'Your Year-on-Year Growth',
				type: 'comparison',
				metrics: [
					['Records growth', 'percent'],
					['Distance growth', 'percent'],
					['Apex medal growth', 'percent'],
					['Competition wins growth', 'percent'],
				],
			},
		],
	},
	{
		id: 'competition',
		title: 'Among the fastest.',
		intro: 'The places you climbed and the records you kept.',
		theme: 'violet',
		art: 'speed',
		blocks: [
			{
				id: 'climbing-the-ranks',
				concept: 14,
				title: 'Climbing the Ranks',
				type: 'chart',
				style: 'line',
				unit: 'count',
				points: ['Jan', 'Apr', 'Jul', 'Oct', 'Dec'],
				metrics: [
					['Starting skill rank', 'rank'],
					['Snapshot skill rank', 'rank'],
					'Places gained',
				],
			},
			{
				id: 'your-rival',
				concept: 15,
				title: 'Your Rival',
				type: 'stats',
				metrics: [
					['Rival', 'text'],
					['Their rank', 'rank'],
					['Your rank', 'rank'],
					'Skill point gap',
				],
			},
			{
				id: 'your-most-valuable-personal-bests',
				concept: 16,
				title: 'Your Most Valuable Personal Bests',
				type: 'ranking',
				ranking: [
					'Skill points',
					'Skill points',
					'Skill points',
					'Skill points',
					'Skill points',
				],
			},
			{
				id: 'among-the-fastest',
				concept: 17,
				title: 'Among the Fastest',
				type: 'stats',
				metrics: ['Top 16', 'Top 5', 'Top 3', 'First place'],
			},
			{
				id: 'every-millisecond-matters',
				concept: 18,
				title: 'Every Millisecond Matters',
				type: 'stats',
				metrics: [['Time saved on PBs', 'milliseconds'], 'Improvements'],
			},
			{
				id: 'your-biggest-improvement',
				concept: 19,
				title: 'Your Best Improvement',
				description:
					'Your biggest gap between the slowest and fastest runs submitted on the same track in 2026.',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Time saved', 'milliseconds'],
					['Slowest run', 'milliseconds', 'record'],
					['Fastest run', 'milliseconds', 'record'],
				],
			},
			{
				id: 'so-close',
				concept: 20,
				title: 'So Close',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Off World Record', 'milliseconds'],
				],
			},
			{
				id: 'your-greatest-comeback',
				concept: 21,
				title: 'Your Greatest Comeback',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Starting place', 'rank'],
					['Final place', 'rank'],
					'Places gained',
				],
			},
			{
				id: 'your-world-record-collection',
				concept: 22,
				title: 'Your Leaderboard Placements',
				description: 'Each level counts once in every top group you reached.',
				type: 'stats',
				metrics: ['World Records', 'Podiums (Top 3)', 'Top 6', 'Top 12'],
			},
			{
				id: 'your-longest-reign',
				concept: 23,
				title: 'Your Longest Reign',
				type: 'stats',
				metrics: [['Track', 'text'], 'Reign days', ['Started', 'date']],
			},
		],
	},
	{
		id: 'medals',
		title: 'Your trophy cabinet.',
		intro: 'Every medal, from Bronze to exclusive Apex.',
		theme: 'ice',
		art: 'medals',
		blocks: [
			{
				id: 'your-trophy-cabinet',
				concept: 24,
				title: 'Your Trophy Cabinet',
				description: 'Medals earned on Personal Bests set in 2026.',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['Bronze', 'Silver', 'Gold', 'Author', 'Expert', 'Apex'],
			},
			{
				id: 'beyond-author-time',
				concept: 25,
				title: 'Beyond Author Time',
				type: 'stats',
				metrics: ['Expert medals', 'Apex medals', ['Top Apex percentile', 'percent']],
			},
			{
				id: 'in-a-league-of-your-own',
				concept: 26,
				title: 'In a League of Your Own',
				type: 'stats',
				metrics: ['Exclusive Apex medals'],
			},
			{
				id: 'your-apex-exclusivity-rate',
				concept: 27,
				title: 'Your Apex Exclusivity Rate',
				type: 'stats',
				metrics: [['Apex exclusivity', 'percent'], 'Exclusive', 'Apex earned'],
			},
			{
				id: 'your-longest-apex-reign',
				concept: 28,
				title: 'Your Longest Apex Reign',
				type: 'stats',
				metrics: [['Track', 'text'], 'Exclusive days'],
			},
			{
				id: 'untouchable',
				concept: 29,
				title: 'Untouchable',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Lead', 'milliseconds'],
					['Second place', 'text'],
				],
			},
			{
				id: 'your-closest-challenger',
				concept: 30,
				title: 'Your Closest Challenger',
				type: 'stats',
				metrics: [
					['Track', 'text'],
					['Challenger', 'text'],
					['Time to Apex', 'milliseconds'],
				],
			},
			{
				id: 'your-adventure',
				concept: 31,
				title: 'Your Adventure',
				type: 'stats',
				metrics: ['Adventure levels', 'Series', 'Medals', ['Progress', 'percent']],
			},
			{
				id: 'your-strongest-percentiles',
				concept: 32,
				title: 'Your Strongest Percentiles',
				type: 'stats',
				metrics: [
					['Records top percentile', 'percent'],
					['Unique tracks top percentile', 'percent'],
					['Decorative blocks top percentile', 'percent'],
				],
			},
		],
	},
	{
		id: 'telemetry',
		title: 'We heard you coming.',
		intro: 'Your year in metres, milliseconds and horn presses.',
		theme: 'orange',
		art: 'speed',
		blocks: [
			{
				id: 'how-far-did-you-go',
				concept: 33,
				title: 'How Far Did You Go?',
				type: 'stats',
				metrics: [
					['Distance', 'km'],
					['Earth laps', 'ratio'],
					['Equivalent marathons', 'ratio'],
				],
			},
			{
				id: 'your-favourite-surface',
				concept: 34,
				title: 'Your Favourite Surface',
				type: 'chart',
				style: 'bars',
				unit: 'km',
				points: ['Tarmac', 'Grass', 'Sand', 'Ice', 'Soap', 'Wood', 'Mud'],
				metrics: [
					['Favourite surface', 'text'],
					['Community tarmac share', 'percent'],
					['Your tarmac share', 'percent'],
				],
			},
			{
				id: 'your-driving-fingerprint',
				concept: 35,
				title: 'Your Driving Fingerprint',
				type: 'stats',
				metrics: [
					['Steering left', 'hours'],
					['Steering right', 'hours'],
					['Driving straight', 'hours'],
				],
			},
			{
				id: 'putting-on-the-brakes',
				concept: 36,
				title: 'Putting on the Brakes',
				type: 'stats',
				metrics: ['Brake presses', ['Braking', 'seconds'], 'Brake-free runs'],
			},
			{
				id: 'make-some-noise',
				concept: 37,
				title: 'Make Some Noise',
				type: 'stats',
				metrics: ['Horn presses', ['Honking', 'hours'], 'Horn-free runs'],
			},
			{
				id: 'four-wheels-are-optional',
				concept: 38,
				title: 'Four Wheels Are Optional',
				type: 'chart',
				style: 'wheels',
				unit: 'seconds',
				points: ['Airborne', 'One wheel', 'Two wheels', 'Three wheels', 'Four wheels'],
			},
			{
				id: 'defying-gravity',
				concept: 39,
				title: 'Defying Gravity',
				type: 'stats',
				metrics: [
					['Airborne time', 'hours'],
					['Top percentile', 'percent'],
				],
			},
			{
				id: 'your-need-for-speed',
				concept: 40,
				title: 'Your Need for Speed',
				type: 'stats',
				metrics: [
					['Fastest average speed', 'km/h'],
					['Run time', 'milliseconds', 'record'],
					['Track', 'text'],
				],
			},
		],
	},
	{
		id: 'creations',
		title: 'You built it. They raced it.',
		intro: 'The tracks you made and the players who made them their favourites.',
		theme: 'pink',
		art: 'track',
		creatorOnly: true,
		blocks: [
			{
				id: 'you-built-it-they-raced-it',
				concept: 41,
				title: 'Your Levels in Numbers',
				type: 'stats',
				metrics: [
					'Publications',
					'Personal Bests on your levels',
					'Records on your levels',
					'Blocks placed',
				],
			},
			{
				id: 'your-most-replayed-creation',
				concept: 45,
				title: 'Your Most Replayed Levels',
				description: 'Your levels with the most records in 2026.',
				type: 'top-levels',
				by: 'Records',
			},
			{
				id: 'your-highest-rated-creation',
				concept: 46,
				title: 'Your Highest Rated Levels',
				description: 'All votes count, including neutral votes. More votes break ties.',
				type: 'top-levels',
				by: 'Rating',
			},
			{
				id: 'your-fan-favourite',
				concept: 44,
				title: 'Your Most Played Levels',
				description: 'Your levels with the most unique racers in 2026.',
				type: 'top-levels',
				by: 'Unique racers',
			},
			{
				id: 'your-creative-journey',
				concept: 42,
				title: 'Your Creative Journey',
				type: 'chart',
				style: 'months',
				unit: 'count',
				points: [
					'Jan',
					'Feb',
					'Mar',
					'Apr',
					'May',
					'Jun',
					'Jul',
					'Aug',
					'Sep',
					'Oct',
					'Nov',
					'Dec',
				],
				metrics: ['Previous-year publications', ['Year-on-year growth', 'percent']],
			},
			{
				id: 'your-building-legacy',
				concept: 43,
				title: 'Your Building Legacy',
				type: 'stats',
				metrics: [
					'Records on your tracks',
					['Racing time generated', 'hours'],
					['Distance by other racers', 'km'],
				],
			},
			{
				id: 'a-little-love-goes-a-long-way',
				concept: 47,
				title: 'A Little Love Goes a Long Way',
				type: 'chart',
				style: 'bars',
				unit: 'count',
				points: ['--', '-', '+', '++'],
				metrics: ['Votes received', ['Approval', 'percent']],
			},
			{
				id: 'your-competitive-creations',
				concept: 48,
				title: 'Your Competitive Creations',
				type: 'stats',
				metrics: ['Featured tracks', ['Most featured', 'text'], 'Appearances'],
			},
			{
				id: 'your-unbeaten-author-times',
				concept: 49,
				title: 'Your Unbeaten Author Times',
				type: 'stats',
				metrics: [
					'Unbeaten Author Times',
					['Closest challenger', 'text'],
					['Gap', 'milliseconds'],
				],
			},
		],
	},
	{
		id: 'building',
		title: 'You built a world.',
		intro: 'A closer look at your blocks, palette and building style.',
		theme: 'ice',
		art: 'blocks',
		pinned: true,
		creatorOnly: true,
		blocks: [
			{
				id: 'your-favourite-block',
				concept: 54,
				title: 'Your Most Used Blocks',
				type: 'ranking',
				ranking: blockPlacements,
			},
			{
				id: 'your-building-scale',
				concept: 51,
				title: 'Your Building Scale',
				type: 'comparison',
				metrics: ['Mean blocks', 'Median blocks', 'Community mean', 'Community median'],
			},
			{
				id: 'your-biggest-creation',
				concept: 52,
				title: 'Your Biggest Creation',
				type: 'stats',
				metrics: [['Track', 'text'], 'Blocks'],
			},
			{
				id: 'less-is-more',
				concept: 53,
				title: 'Less Is More',
				type: 'stats',
				metrics: [['Track', 'text'], 'Blocks'],
			},
			{
				id: 'your-signature-block',
				concept: 55,
				title: 'Your Signature Block',
				type: 'stats',
				metrics: [
					['Signature block', 'text'],
					'Placements',
					['Community usage multiple', 'ratio'],
				],
			},
			{
				id: 'your-toolbox',
				concept: 56,
				title: 'Your Toolbox',
				type: 'stats',
				metrics: ['Distinct block types', ['Catalogue coverage', 'percent']],
			},
			{
				id: 'your-signature-paint',
				concept: 57,
				title: 'Your Signature Paint',
				type: 'stats',
				metrics: [
					['Signature paint', 'text'],
					['Share', 'percent'],
				],
			},
			{
				id: 'your-colour-palette',
				concept: 58,
				title: 'Your Colour Palette',
				type: 'chart',
				style: 'paints',
				unit: 'percent',
				points: ['Purple', 'Concrete', 'Ice', 'Orange', 'Yellow', 'Other'],
				metrics: ['Distinct paints'],
			},
			{
				id: 'your-favourite-combination',
				concept: 59,
				title: 'Your Favourite Combination',
				type: 'stats',
				metrics: [['Combination', 'text'], 'Placements'],
			},
			{
				id: 'your-most-diverse-creation',
				concept: 60,
				title: 'Your Most Diverse Creation',
				type: 'stats',
				metrics: [['Track', 'text'], 'Block types', 'Paints'],
			},
			{
				id: 'your-decorative-touch',
				concept: 61,
				title: 'Your Decorative Touch',
				type: 'stats',
				metrics: ['Decorative blocks', ['Share', 'percent']],
			},
			{
				id: 'your-checkpoints',
				concept: 62,
				title: 'Your Checkpoints',
				type: 'stats',
				metrics: ['Checkpoints', ['Average per track', 'ratio']],
			},
			{
				id: 'your-inner-engineer',
				concept: 63,
				title: 'Your Inner Engineer',
				type: 'stats',
				metrics: ['Logic blocks', 'Tracks using logic', ['Most complex', 'text']],
			},
			{
				id: 'your-building-efficiency',
				concept: 64,
				title: 'Your Building Efficiency',
				type: 'stats',
				metrics: [
					['Positive votes per 100 blocks', 'ratio'],
					['Unique racers per 100 blocks', 'ratio'],
					['Racing hours per 100 blocks', 'ratio'],
				],
			},
			{
				id: 'your-building-style',
				concept: 65,
				title: 'Your Building Style',
				type: 'stats',
				metrics: [
					['Building style', 'text'],
					['Decorative share', 'percent'],
				],
			},
		],
	},
	{
		id: 'voting',
		title: 'You spread the love.',
		intro: 'The creators and tracks you supported.',
		theme: 'lime',
		art: 'none',
		blocks: [
			{
				id: 'your-voting-fingerprint',
				concept: 67,
				title: 'Your Voting Fingerprint',
				type: 'chart',
				style: 'ratings',
				unit: 'count',
				points: voteLabels,
			},
			{
				id: 'your-favourite-supported-creator',
				concept: 68,
				title: 'Your Top Mappers by ++ Votes',
				type: 'ranking',
				ranking: ['++ votes', '++ votes', '++ votes'],
			},
			{
				id: 'spreading-the-love',
				concept: 69,
				title: 'Your Top Mappers by Positive Votes',
				type: 'ranking',
				ranking: ['+ and ++ votes', '+ and ++ votes', '+ and ++ votes'],
			},
		],
	},
	{
		id: 'events',
		title: 'Made for competition.',
		intro: 'Your strongest moments in organised competition.',
		theme: 'violet',
		art: 'podium',
		blocks: [
			{
				id: 'your-competitive-year',
				concept: 70,
				title: 'Your Competitive Year',
				type: 'stats',
				metrics: ['Tournament entries', 'Victories', 'Podiums', 'Competition tracks'],
			},
			{
				id: 'your-super-league-journey',
				concept: 71,
				title: 'Your Super League Journey',
				type: 'stats',
				metrics: [
					'Super League rounds',
					'Total points',
					['Championship place', 'rank'],
					['Participation', 'text'],
				],
			},
			{
				id: 'your-super-league-highlights',
				concept: 72,
				title: 'Your Super League Highlights',
				type: 'stats',
				metrics: [
					['Best round place', 'rank'],
					['Average place', 'rank'],
					'Victories',
					'Podiums',
				],
			},
			{
				id: 'your-level-contest-journey',
				concept: 73,
				title: 'Your Level Contest Journey',
				type: 'stats',
				metrics: ['Submissions', 'Collaborations', 'Selected tracks', 'Community votes'],
			},
			{
				id: 'your-level-contest-awards',
				concept: 74,
				title: 'Your Level Contest Awards',
				type: 'stats',
				metrics: ['Track Layout awards', 'Decoration awards', ['Winning track', 'text']],
			},
			{
				id: 'your-track-of-the-day-journey',
				concept: 75,
				title: 'Your Track of the Day Journey',
				type: 'stats',
				metrics: [
					'Entries',
					'Wins',
					'Podiums',
					['Best place', 'rank'],
					['Average place', 'rank'],
					'Points',
					'Streak',
				],
			},
			{
				id: 'your-track-of-the-week-journey',
				concept: 76,
				title: 'Your Track of the Week Journey',
				type: 'stats',
				metrics: [
					'Entries',
					'Wins',
					'Podiums',
					['Best place', 'rank'],
					['Average place', 'rank'],
					'Points',
					'Streak',
				],
			},
			{
				id: 'your-track-of-the-month-journey',
				concept: 77,
				title: 'Your Track of the Month Journey',
				type: 'stats',
				metrics: [
					'Entries',
					'Wins',
					'Podiums',
					['Best place', 'rank'],
					['Average place', 'rank'],
					'Points',
					'Streak',
				],
			},
			{
				id: 'your-finest-competitive-moment',
				concept: 78,
				title: 'Your Finest Competitive Moment',
				type: 'stats',
				metrics: [
					['Closest victory', 'milliseconds'],
					['Event', 'text'],
					['Track', 'text'],
				],
			},
			{
				id: 'your-tournament-progression',
				concept: 79,
				title: 'Your Tournament Progression',
				type: 'chart',
				style: 'line',
				unit: 'count',
				points: ['Jan', 'Apr', 'Jul', 'Oct', 'Dec'],
				metrics: [
					['First event rank', 'rank'],
					['Final event rank', 'rank'],
					'Places gained',
				],
			},
		],
	},
	{
		id: 'awards',
		title: 'You left your mark.',
		intro: 'Your wins, podiums and nearest misses.',
		theme: 'ink',
		art: 'podium',
		pinned: true,
		blocks: [
			{
				id: 'your-community-awards',
				concept: 80,
				title: 'Your Community Awards',
				type: 'ranking',
				ranking: [
					'Decorative blocks',
					'Unique tracks',
					'Positive votes',
					'Strong positive votes',
					['Track', 'text'],
				],
				metrics: ['Awards won'],
			},
			{
				id: 'your-podium-finishes',
				concept: 81,
				title: 'Your Podium Finishes',
				type: 'ranking',
				ranking: ['Distinct paints', ['Usage multiple', 'ratio'], 'Exclusive medals'],
				metrics: ['Second places', 'Third places'],
			},
			{
				id: 'your-near-misses',
				concept: 82,
				title: 'Your Near Misses',
				type: 'ranking',
				ranking: ['Blocks placed'],
				metrics: [['Master Builder place', 'rank'], 'Blocks short of podium'],
			},
			{
				id: 'your-hall-of-fame-placements',
				concept: 83,
				title: 'Your Hall of Fame Placements',
				type: 'ranking',
				ranking: ['Blocks placed', 'Logic blocks'],
				metrics: [
					['Master Builder place', 'rank'],
					['The Engineer place', 'rank'],
					['Top decoration percentile', 'percent'],
				],
			},
			{
				id: 'your-award-trophy-cabinet',
				concept: 84,
				title: 'Your Award Trophy Cabinet',
				type: 'award',
				criteria:
					'Recognises the most decorative blocks used across Workshop publications.',
				description: 'Your award snapshot, with the original community criteria.',
				ranking: ['Decorative blocks', 'Decorative blocks'],
			},
		],
	},
	{
		id: 'personality',
		title: 'The Explorer.',
		intro: 'There is always another track waiting to be discovered.',
		theme: 'orange',
		art: 'track',
		blocks: [
			{
				id: 'your-racing-personality',
				concept: 85,
				title: 'Your Racing Personality',
				type: 'stats',
				metrics: [['Racing personality', 'text'], 'Unique tracks', 'Creators discovered'],
			},
			{
				id: 'your-creator-personality',
				concept: 86,
				title: 'Your Creator Personality',
				type: 'stats',
				creatorOnly: true,
				metrics: [['Creator personality', 'text'], 'Decorative blocks'],
			},
			{
				id: 'what-makes-you-unique',
				concept: 87,
				title: 'What Makes You Unique',
				type: 'stats',
				metrics: ['Brake-free runs', 'Distinct collaborators', 'Exclusive Apex medals'],
			},
			{
				id: 'your-year-compared',
				concept: 88,
				title: 'Your Year Compared',
				type: 'comparison',
				metrics: [
					['Racing hours vs typical racer', 'ratio'],
					['Blocks vs average creator', 'ratio'],
					['Unique tracks vs community median', 'ratio'],
				],
			},
		],
	},
	{
		id: 'explore',
		title: 'Run it back.',
		intro: 'Open your favourite tracks, rivals, events and replays.',
		theme: 'ice',
		art: 'none',
		blocks: [
			{
				id: 'explore-your-tracks',
				concept: 89,
				title: 'Explore Your Tracks',
				type: 'preview',
				kind: 'tracks',
				items: [
					{
						panels: [
							{
								label: 'Track snapshot',
								metrics: [
									'Your records',
									['Your rank', 'rank'],
									['Your best time', 'milliseconds', 'record'],
								],
							},
						],
					},
				],
				playlist: 6,
			},
			{
				id: 'explore-your-creations',
				concept: 90,
				title: 'Explore Your Creations',
				type: 'preview',
				kind: 'tracks',
				creatorOnly: true,
				items: [
					{
						panels: [
							{
								label: 'Track snapshot',
								metrics: [
									'Publications',
									['Approval', 'percent'],
									'Decorative blocks',
								],
							},
							{
								label: 'Leaderboard',
								metrics: [
									['First place time', 'milliseconds'],
									['Second place time', 'milliseconds'],
									['Third place time', 'milliseconds'],
								],
							},
							{
								label: 'Record history',
								metrics: [
									['First personal best', 'milliseconds'],
									['Year-end personal best', 'milliseconds'],
								],
							},
						],
					},
				],
				playlist: 6,
			},
			{
				id: 'explore-your-rivals',
				concept: 91,
				title: 'Explore Your Rivals',
				type: 'preview',
				kind: 'players',
				items: [
					{
						panels: [
							{
								label: 'Profile',
								metrics: [
									['Their rank', 'rank'],
									['Your rank', 'rank'],
									'Difference',
								],
							},
							{
								label: 'Comparison',
								metrics: [
									['Featured player rank', 'rank'],
									['Comparison player rank', 'rank'],
									'Skill point gap',
								],
							},
						],
					},
				],
			},
			{
				id: 'relive-your-competitions',
				concept: 92,
				title: 'Relive Your Competitions',
				type: 'preview',
				kind: 'events',
				items: [
					{
						panels: [
							{ label: 'Results', metrics: ['Entries', 'Wins', 'Podiums'] },
							{
								label: 'Featured tracks',
								metrics: [
									['Final', 'text'],
									['Qualifier', 'text'],
								],
							},
							{
								label: 'Standings',
								metrics: [
									['Winner', 'text'],
									['Second', 'text'],
									['Third', 'text'],
								],
							},
						],
						live: '/totd',
					},
				],
			},
			{
				id: 'relive-your-best-runs',
				concept: 93,
				title: 'Relive Your Best Runs',
				description: 'Your highest-scoring replay on each level. Longer runs break ties.',
				type: 'top-levels',
				by: 'Level points',
			},
		],
	},
	{
		id: 'recap',
		title: 'Your year, unsoaped.',
		intro: 'Your snapshot at a glance.',
		theme: 'lime',
		art: 'track',
		blocks: [
			{
				id: 'your-year-unsoaped',
				concept: 94,
				title: 'Your Year, Unsoaped',
				type: 'summary',
				metrics: [
					'Tracks played',
					'Records',
					'Apex medals',
					'Awards',
					['Top percentile', 'percent'],
					['Personality', 'text'],
				],
			},
		],
	},
] satisfies ChapterCopy[]

export function presentUnsoaped(snapshot: UnsoapedSnapshot) {
	const { community, player } = snapshot
	return storyViewSchema.parse({
		community: {
			schemaVersion: community.schemaVersion,
			year: community.year,
			through: community.through,
			story: 'community',
			chapters: chapters(communityCopy, community),
		},
		player: {
			schemaVersion: player.schemaVersion,
			year: player.year,
			through: player.through,
			story: 'player',
			chapters: chapters(playerCopy, player),
			player: {
				name: entity(player.steamId),
				steamId: player.steamId,
				eligiblePublications: player.eligiblePublications,
			},
		},
	})
}

export const unsoapedFixture = presentUnsoaped(unsoapedSnapshot)
