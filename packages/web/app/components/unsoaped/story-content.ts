import type { UnsoapedSnapshot } from '../../../shared/unsoaped/schema'
import type { FeaturedTrack } from './featured-tracks'
import { formatMetric } from './format'
import { gameName } from './game-names'
import { lobbyActivity } from './lobby-activity'
import {
	communitySchema,
	playerSchema,
	storyViewSchema,
	type UnsoapedBlock,
	type UnsoapedChapter,
	type UnsoapedMetric,
	type UnsoapedRanking,
	type UnsoapedStory,
} from './story-schema'
import { playerSeasons, seasonHighlights, tournamentMargins, trackResults } from './tournaments'

type Value = number | string | null
type MetricCopy =
	| string
	| [label: string, unit: Exclude<UnsoapedMetric['unit'], 'record-time'>, reference?: 'record']
type Block<T extends UnsoapedBlock['type']> = Extract<UnsoapedBlock, { type: T }>
type TopLevels = Pick<Block<'preview'>, 'id' | 'concept' | 'title' | 'description' | 'image'> & {
	type: 'top-levels'
	by:
		| 'Competitions'
		| 'Gap'
		| 'Personal records'
		| 'Records'
		| 'Unique racers'
		| 'Checkpoints'
		| 'Logic blocks'
		| 'Votes'
		| 'Rating'
		| 'Level points'
}
type ChartRanking = { title: string; description?: string; results: MetricCopy[] }
type PreviewPanel = { label: string; metrics: MetricCopy[] }
type PreviewItem = { panels: PreviewPanel[]; live?: string }
type LevelCandidate = { score: number; tie: number; item: Block<'preview'>['items'][number] }
type ChartCopy = Omit<Block<'chart'>, 'points' | 'metrics' | 'ranking'> & {
	points: string[]
	metrics?: MetricCopy[]
	ranking?: ChartRanking
}
type PreviewCopy = Omit<Block<'preview'>, 'items' | 'playlist' | 'replay'> & {
	items: PreviewItem[]
	playlist?: number
}
type BlockCopy =
	| TopLevels
	| (Omit<Block<'stats'> | Block<'comparison'> | Block<'summary'>, 'metrics'> & {
			metrics: MetricCopy[]
	  })
	| ChartCopy
	| (Omit<Block<'ranking'>, 'ranking' | 'metrics'> & {
			ranking: MetricCopy[]
			metrics?: MetricCopy[]
	  })
	| (Omit<Block<'award'>, 'ranking'> & { ranking: MetricCopy[] })
	| PreviewCopy
type TrackCopy = Pick<UnsoapedBlock, 'id' | 'title' | 'concept'> & {
	type: 'track'
	series: 0 | 1 | 2
}
type ChapterCopy = Omit<UnsoapedChapter, 'blocks'> & { blocks: (BlockCopy | TrackCopy)[] }

const blockPlacements: MetricCopy[] = Array.from({ length: 6 }, () => 'Placements' as const)
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const voteLabels = ['--', '-', '0', '+', '++']

const versionChart = {
	id: 'gtr-versions',
	concept: 8,
	title: 'GTR Through the Year',
	description: 'The share of records submitted with each version of GTR.',
	type: 'chart',
	style: 'versions',
	unit: 'count',
	points: [] as string[],
} satisfies BlockCopy

function groupVersions(points: { label: string; value: number }[]): typeof points {
	const counts = new Map<string, number>()
	for (const { label, value } of points) {
		if (!value) continue
		const version = label.split('.').slice(0, 2).join('.')
		counts.set(version, (counts.get(version) ?? 0) + value)
	}
	return Array.from(counts, ([label, value]) => ({ label, value })).sort((a, b) =>
		a.label.localeCompare(b.label, 'en', { numeric: true }),
	)
}

type Context = {
	names: Record<string, string>
	images: Record<string, string>
	rankedPlaylist?: Block<'preview'>['rankedPlaylist']
	tracks: readonly FeaturedTrack[]
	versions: string[]
	calendar?: typeof lobbyActivity
	player?: boolean
	year?: number
}
function presentation({
	names: entityNames,
	images: thumbnails,
	tracks: featuredTracks,
	rankedPlaylist,
	versions,
	calendar = lobbyActivity,
	player,
	year,
}: Context): {
	entity: (value: Value | undefined) => string | undefined
	chapters: (copy: ChapterCopy[], document: UnsoapedSnapshot['community']) => UnsoapedChapter[]
} {
	function entity(value: Value | undefined): string | undefined {
		return typeof value === 'string'
			? (entityNames as Record<string, string>)[value]
			: undefined
	}

	function thumbnail(id: Value | undefined): string | undefined {
		return typeof id === 'string' ? (thumbnails as Record<string, string>)[id] : undefined
	}

	function entityLink(id: Value | undefined): string | undefined {
		if (typeof id !== 'string') return undefined
		if (/^[0-9a-f]{32}$/.test(id)) return `/level/${id.toUpperCase()}`
		if (/^[0-9]{17}$/.test(id)) return `/user/${id}`
	}

	function recordLink(id: Value | undefined): string | undefined {
		return typeof id === 'number' && id > 0 ? `/record/${id}` : undefined
	}

	function playlistLevel(
		id: Value | undefined,
	): NonNullable<Block<'preview'>['playlist']>[number] {
		const level = featuredTracks.find(({ workshopId }) => workshopId === id)
		if (!level) throw new Error(`Unknown Unsoaped playlist item: ${id}`)
		return {
			UID: level.uid,
			Name: level.name,
			Author: level.author,
			WorkshopID: level.workshopId,
		}
	}

	function topLevels(
		{ by, id, concept, title, description, image }: TopLevels,
		values: Value[],
	): Block<'preview'> {
		const runs = by === 'Level points'
		const metrics: UnsoapedMetric[] = []
		let index = 0
		if (by === 'Competitions' || by === 'Gap') {
			const total = values[index++]
			if (typeof total === 'number')
				metrics.push({
					label: by === 'Gap' ? 'Unbeaten Author Times' : 'Featured levels',
					unit: 'count',
					value: total,
				})
			if (by === 'Competitions') {
				const appearances = values[index++]
				if (typeof appearances === 'number')
					metrics.push({ label: 'Appearances', unit: 'count', value: appearances })
			}
		}
		if (by === 'Checkpoints') {
			const total = values[index++]
			const average = values[index++]
			if (typeof total === 'number')
				metrics.push({ label: 'Checkpoints', unit: 'count', value: total })
			if (typeof average === 'number')
				metrics.push({ label: 'Average per level', unit: 'ratio', value: average })
		}

		const candidates: LevelCandidate[] = []
		while (index < values.length) {
			const key = values[index++]
			const name = entity(key)
			const to = entityLink(key)
			let result: string | undefined
			const stats: UnsoapedMetric[] = []
			let live: string | undefined
			let score: number
			let tie = 0
			if (by === 'Competitions') {
				const racers = values[index++]
				const competitions = values[index++]
				if (typeof racers !== 'number' || typeof competitions !== 'string') continue
				score = racers
				stats.push({ label: 'Unique racers', unit: 'count', value: racers })
				if (competitions.startsWith('/')) {
					const paths = competitions.split(',')
					result = paths[0]
					for (const path of paths) {
						const [, series, slug, round] = path.split('/')
						const value =
							series === 'super-league'
								? `ZSL S${slug?.slice(7)} R${round?.slice(6)}`
								: `${series?.toUpperCase()} ${slug}`
						stats.push({ label: 'Result', unit: 'text', value, to: path })
					}
				} else {
					// Older recaps only stored series names.
					stats.push({ label: by, unit: 'text', value: competitions })
				}
			} else if (by === 'Gap') {
				const challenger = values[index++]
				const gap = values[index++]
				const playerName = entity(challenger)
				if (!playerName || typeof gap !== 'number' || gap <= 0) continue
				score = -gap
				stats.push(
					{ label: by, unit: 'milliseconds', value: gap },
					{
						label: 'Closest challenger',
						unit: 'text',
						value: playerName,
						to: entityLink(challenger),
					},
				)
			} else if (by === 'Rating') {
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
					to: result ?? to,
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
			if (items.length === 6) break
		}
		return {
			id,
			concept,
			title,
			description,
			image,
			type: 'preview',
			kind: runs ? 'ghosts' : 'tracks',
			ranked: true,
			items,
			metrics: metrics.length ? metrics : undefined,
		}
	}

	function presentBlock(definition: BlockCopy, values: Value[], through: string): UnsoapedBlock {
		let copy = definition
		// Earlier recaps stored a three-value summary without a level grid.
		if (
			copy.type === 'top-levels' &&
			values.length === 3 &&
			(copy.by === 'Competitions' || copy.by === 'Gap')
		) {
			const { by, ...base } = copy
			copy = {
				...base,
				type: 'stats',
				metrics:
					by === 'Competitions'
						? ['Featured levels', ['Most featured', 'text'], 'Appearances']
						: [
								'Unbeaten Author Times',
								['Closest challenger', 'text'],
								['Gap', 'milliseconds'],
							],
			}
		}
		if (copy.type === 'top-levels') return topLevels(copy, values)
		let index = 0
		const read = (): Value | undefined => values[index++]
		const metric = (definition: MetricCopy, keepZero = false): UnsoapedMetric[] => {
			const [label, unit, reference] =
				typeof definition === 'string' ? ([definition, 'count'] as const) : definition
			const raw = read()
			if (
				unit === 'percent' &&
				typeof raw === 'number' &&
				raw <= 0 &&
				(copy.id === 'your-year-on-year-growth' || copy.id === 'a-growing-community')
			)
				return []
			if (copy.id === 'so-close' && unit === 'milliseconds' && raw === 0)
				return [{ label, unit: 'text', value: 'Tied with the World Record' }]
			const to = reference === 'record' ? recordLink(read()) : undefined
			if (unit === 'date-range') {
				const end = read()
				return typeof raw === 'string' && typeof end === 'string'
					? [{ label, unit, value: [raw, end] }]
					: []
			}
			if (unit === 'text') {
				const value = entity(raw)
				return value
					? [{ label, unit, value, to: entityLink(raw), image: thumbnail(raw) }]
					: []
			}
			if (unit === 'date') return typeof raw === 'string' ? [{ label, unit, value: raw }] : []
			return typeof raw === 'number' &&
				(!player ||
					raw !== 0 ||
					keepZero ||
					(copy.id === 'your-global-ranking' && unit === 'count') ||
					copy.id.startsWith('standing-'))
				? [{ label, unit, value: raw, to }]
				: []
		}
		const rankingRows = (definitions: MetricCopy[]): UnsoapedRanking =>
			definitions.flatMap((definition) => {
				const id = read()
				const name = typeof id === 'number' ? gameName('block', id) : entity(id)
				const place = read()
				const [result] = metric(
					definition,
					typeof id === 'string' && id.startsWith('standing-'),
				)
				return name && typeof place === 'number' && place > 0 && result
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
				if (copy.style === 'calendar') return calendar(copy, values, through, entity)
				const points = (copy.style === 'versions' ? versions : copy.points).flatMap(
					(label) => {
						const value = read()
						if (typeof value !== 'number') return []
						if (
							!value &&
							(copy.id === 'your-trophy-cabinet' ||
								['ratings', 'wheels', 'paints'].includes(copy.style))
						)
							return []
						return [{ label, value }]
					},
				)
				if (copy.style === 'versions')
					return {
						...copy,
						points: groupVersions(points),
						metrics: undefined,
						ranking: undefined,
					}
				const metrics = copy.metrics?.flatMap((definition) => metric(definition)) ?? []
				if (copy.style === 'ratings') {
					const total = points.reduce((sum, { value }) => sum + value, 0)
					const positive = points.reduce(
						(sum, { label, value }) =>
							label === '+' || label === '++' ? sum + value : sum,
						0,
					)
					const received = copy.id === 'a-little-love-goes-a-long-way'
					metrics.push({
						label: received ? 'Votes received' : 'Votes cast',
						unit: 'count',
						value: total,
					})
					if (total > 0) {
						metrics.push({
							label: received ? 'Approval' : 'Positive share of all votes',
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
				const definitions =
					copy.id === 'big-and-small'
						? copy.ranking.slice(0, Math.floor(values.length / 3))
						: copy.id === 'community-hall-of-fame'
							? copy.ranking.slice(0, Math.max(0, values.length - 2) / 3)
							: [...copy.ranking]
				if (copy.type === 'award' && values.length >= 9 && definitions.length === 2) {
					const third = definitions[1]
					if (third) definitions.push(third)
				}
				const ranking = rankingRows(definitions)
				return copy.type === 'award'
					? { ...copy, ranking }
					: {
							...copy,
							ranking,
							metrics: copy.metrics?.flatMap((definition) => metric(definition)),
						}
			}
			case 'preview': {
				const definitions = copy.playlist
					? copy.items.slice(0, values.filter((v) => typeof v === 'string').length)
					: copy.items
				const items = definitions
					.map((item) => {
						const id = read()
						const panels = item.panels.flatMap((panel) => {
							const metrics: UnsoapedMetric[] =
								copy.id === 'award-winning-tracks'
									? [{ label: 'Award', unit: 'text', value: panel.label }]
									: panel.metrics.flatMap((definition) => metric(definition))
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
						return { title: entity(id) ?? '', panels, live, to, image }
					})
					.filter((item) => item.title && item.panels.length)
				const playlist =
					copy.playlist && values.length > index
						? Array.from(
								{ length: Math.min(values.length - index, copy.playlist) },
								() => playlistLevel(read()),
							)
						: undefined
				return {
					...copy,
					items,
					playlist,
					rankedPlaylist: copy.playlist ? rankedPlaylist : undefined,
				}
			}
			default:
				return {
					...copy,
					metrics: copy.metrics.flatMap((definition) => metric(definition)),
				}
		}
	}

	function translate(text: string): string {
		return text.replaceAll('{year}', String(year))
	}
	function chapters(
		copy: ChapterCopy[],
		{ values, through, year: recapYear }: UnsoapedSnapshot['community'],
	): UnsoapedChapter[] {
		const favouriteRacers = new Map<string, number>()
		return copy.flatMap((chapter) => {
			const blocks = chapter.blocks.flatMap((definition): UnsoapedBlock[] => {
				if (definition.type === 'track')
					return trackResults(definition, values, entityNames, thumbnails, recapYear)
				if (values['player-league-seasons']) {
					if (definition.id === 'your-super-league-journey') return playerSeasons(values)
					if (definition.id === 'your-super-league-highlights') return []
				}
				// Older editions keep their original combined cards.
				if (definition.id === 'super-league-champions' && values['league-rounds'])
					return seasonHighlights(values, entityNames, recapYear)
				if (
					definition.id === 'down-to-the-millisecond' &&
					(values['closest-tournament-finishes'] || values['largest-tournament-margins'])
				)
					return tournamentMargins(values, entityNames, thumbnails)
				let block: BlockCopy = definition
				let raw =
					values[block.id === 'adventure-awaits' ? 'a-mountain-of-medals' : block.id]
				if (player && block.id === 'beyond-author-time') {
					const exclusivity = values['your-apex-exclusivity-rate']
					raw = [raw?.[2] ?? null, exclusivity?.[0] ?? null, exclusivity?.[1] ?? null]
				}
				if (!raw || (block.id === versionChart.id && !raw.some(Boolean))) return []
				let source =
					block.id === 'you-built-it-they-raced-it'
						? [...raw, values['block-by-block']?.[0] ?? null]
						: raw
				if (
					['a-year-in-colour', 'your-colour-palette'].includes(block.id) &&
					block.type === 'chart'
				) {
					const labels: string[] = []
					const counts: Value[] = []
					const paints = block.style === 'paints'
					for (let i = 0; i < source.length - 1; i += 2) {
						labels.push(
							source[i] === null
								? 'Other'
								: gameName(paints ? 'paint' : 'block', Number(source[i])),
						)
						counts.push(source[i + 1] ?? null)
					}
					if (paints) counts.push(source.at(-1) ?? null)
					block = { ...block, points: labels }
					source = counts
				}
				// Earlier recaps stored four buckets followed by total votes and approval.
				if (block.id === 'a-little-love-goes-a-long-way' && source.length === 6) {
					const [bad, low, good, great, total] = source.map(Number)
					const neutral =
						Number(total) - Number(bad) - Number(low) - Number(good) - Number(great)
					source = [...source.slice(0, 2), neutral, ...source.slice(2, 4)]
				}
				if (block.id === 'perfect-combinations' && block.type === 'stats') {
					const metrics: string[] = []
					const counts: Value[] = []
					for (let i = 0; i < source.length; i += 3) {
						metrics.push(
							gameName('block', Number(source[i])) +
								' + ' +
								gameName('paint', Number(source[i + 1])),
						)
						counts.push(source[i + 2] ?? null)
					}
					block = { ...block, metrics }
					source = counts
				}
				const result = presentBlock(
					{
						...block,
						title: translate(block.title),
						description: block.description ? translate(block.description) : undefined,
					},
					source,
					through,
				)
				if (result.type === 'chart') {
					if (!result.points.length || (player && !result.points.some((p) => p.value)))
						return []
					if (!result.ranking?.rows.length) result.ranking = undefined
					if (player && result.metrics)
						result.metrics = result.metrics.filter((m) => m.value !== 0)
				} else if (result.type === 'ranking' || result.type === 'award') {
					if (!result.ranking.length) return []
				} else if (result.type !== 'preview' && !result.metrics.length) return []
				if ('metrics' in result && !result.metrics?.length)
					Reflect.deleteProperty(result, 'metrics')
				if (result.type === 'preview' && result.id === 'the-communitys-favourite-tracks') {
					for (const item of result.items) {
						const racers = item.panels[0]?.metrics.find(
							(m) => m.label === 'Unique racers',
						)
						if (item.to && typeof racers?.value === 'number')
							favouriteRacers.set(item.to, racers.value)
					}
				}
				if (result.type === 'preview' && result.id === 'explore-the-years-tracks') {
					for (const item of result.items) {
						if (!item.to) continue
						const racers = favouriteRacers.get(item.to)
						for (const panel of item.panels)
							panel.metrics = panel.metrics.filter(
								(m) => m.label !== 'Unique racers' || m.value !== racers,
							)
					}
				}
				if (result.type === 'preview' && player) {
					for (const item of result.items) {
						for (const panel of item.panels)
							panel.metrics = panel.metrics.filter(
								(m) => m.unit !== 'count' || m.value !== 0,
							)
						item.panels = item.panels.filter((p) => p.metrics.length)
					}
					result.items = result.items.filter((i) => i.panels.length)
				}
				if (result.id === 'your-global-ranking')
					result.description = `1 Jan – ${formatMetric({ label: '', unit: 'date', value: through })}`
				return result.type === 'preview' && !result.items.length ? [] : [result]
			})
			return blocks.length
				? [
						{
							...chapter,
							title: translate(chapter.title),
							intro: translate(chapter.intro),
							blocks,
						},
					]
				: []
		})
	}

	return { chapters, entity }
}

function surfaceAward(title: string, surface: string): Extract<BlockCopy, { type: 'award' }> {
	const distance: MetricCopy = [`Distance on ${surface.toLowerCase()}`, 'km']
	return {
		id: title.toLowerCase().replaceAll(' ', '-'),
		concept: 54,
		title,
		type: 'award',
		criteria: `Most distance covered on ${surface} (completed runs only)`,
		ranking: [distance, distance, distance],
	}
}

const communityCopy = [
	{
		id: 'racing',
		title: 'Gravity was busy.',
		intro: 'The community’s year in racing.',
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
				description: 'Online rooms in {year}, excluding rooms hosted by ZeepCentraal.',
				type: 'chart',
				style: 'calendar',
				unit: 'count',
				points: [],
			},
			versionChart,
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
				title: 'Every Kind of Surface',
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
				title: 'Medals awarded this year',
				type: 'chart',
				style: 'funnel',
				unit: 'count',
				points: ['Bronze', 'Silver', 'Gold', 'Author', 'Expert', 'Apex'],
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
		intro: 'The levels that kept the community rolling.',
		theme: 'pink',
		art: 'track',
		blocks: [
			{
				id: 'a-world-built-by-you',
				concept: 20,
				title: 'A World Built by You',
				description: 'Public or unlisted levels published to the Steam Workshop.',
				type: 'stats',
				metrics: ['Workshop releases', 'Creators', 'First-time creators', 'Collaborations'],
			},
			{
				id: 'the-communitys-favourite-tracks',
				concept: 21,
				title: "The Community's Favourite Levels",
				description: 'The non-Adventure levels raced by the most players in {year}.',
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
					results: Array<string>(6).fill('Positive votes'),
				},
			},
			{
				id: 'the-people-behind-the-tracks',
				concept: 23,
				title: 'The People Behind the Levels',
				type: 'preview',
				kind: 'players',
				ranked: true,
				items: Array.from({ length: 6 }, () => ({
					panels: [
						{
							label: 'Creator',
							metrics: [
								'Unique racers reached',
								'Records on levels',
								['Racing time generated', 'hours'],
							] as MetricCopy[],
						},
					],
				})),
			},
		],
	},
	{
		id: 'building',
		title: 'Block by block.',
		intro: 'A closer look at the levels creators put together.',
		theme: 'ice',
		art: 'blocks',
		pinned: true,
		blocks: [
			{
				id: 'block-by-block',
				concept: 24,
				title: ' ',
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
				title: 'Level Size Extremes',
				type: 'preview',
				kind: 'tracks',
				items: [
					{ panels: [{ label: 'Largest level', metrics: ['Blocks placed'] }] },
					{ panels: [{ label: 'Smallest level', metrics: ['Blocks placed'] }] },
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
				title: 'A Year of Colours',
				type: 'chart',
				style: 'paints',
				unit: 'percent',
				points: [],
				metrics: ['Unique paints'],
			},
			{
				id: 'perfect-combinations',
				concept: 29,
				title: 'Perfect Combinations',
				type: 'stats',
				metrics: [],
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
					'Average blocks per level using logic',
				],
			},
			{
				id: 'most-complex-levels',
				concept: 26,
				title: 'Most Complex Levels',
				description: 'The levels with the most logic blocks.',
				type: 'top-levels',
				by: 'Logic blocks',
			},
		],
	},
	{
		id: 'competitions',
		title: 'Down to the millisecond.',
		intro: 'Zeepkist Super League and ZeepCentraal Tournaments',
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
				title: 'Super League Highlights',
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
				id: 'most-voted-contest-levels',
				concept: 35,
				title: 'Most Voted Contest Levels',
				description: 'Votes across all contest categories combined.',
				type: 'top-levels',
				by: 'Votes',
			},
			{
				id: 'award-winning-tracks',
				concept: 36,
				title: 'Award-Winning Levels',
				type: 'preview',
				kind: 'tracks',
				ranked: true,
				items: ['Level Layout', 'Decoration', 'Overall'].map((category) => ({
					panels: [{ label: category, metrics: [] }],
				})),
			},
			{
				id: 'track-of-the-day',
				concept: 37,
				title: 'Track of the Day',
				type: 'track',
				series: 2,
			},
			{
				id: 'track-of-the-week',
				concept: 38,
				title: 'Track of the Week',
				type: 'track',
				series: 0,
			},
			{
				id: 'track-of-the-month',
				concept: 39,
				title: 'Track of the Month',
				type: 'track',
				series: 1,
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
				title: 'The Machine',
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
			surfaceAward('The Ice Skater', 'Ice'),
			surfaceAward('The Mudslinger', 'Mud'),
			surfaceAward('The Lumberjack', 'Wood'),
			surfaceAward('The Groundskeeper', 'Grass'),
			surfaceAward('The Dune Runner', 'Sand'),
			surfaceAward('The Soap Surfer', 'Soap'),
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
		intro: 'Turning imagination into levels, one block at a time.',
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
				ranking: ['Distinct paints', 'Distinct paints'],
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
			{
				id: 'community-hall-of-fame',
				concept: 79,
				title: 'Community Hall of Fame',
				type: 'ranking',
				ranking: ['Awards won', 'Awards won', 'Awards won'],
				metrics: ['Award groups', 'Individual awards'],
			},
		],
	},
	{
		id: 'explore',
		title: 'Take another run.',
		intro: 'Explore the levels and runs behind the year.',
		theme: 'ice',
		art: 'none',
		blocks: [
			{
				id: 'explore-the-years-tracks',
				concept: 80,
				title: "Explore the Year's Levels",
				type: 'preview',
				kind: 'tracks',
				ranked: true,
				items: Array.from({ length: 6 }, () => ({
					panels: [{ label: 'Level snapshot', metrics: ['Unique racers', 'Records'] }],
				})),
				playlist: 6,
			},
			{
				id: 'relive-the-best-runs',
				concept: 83,
				title: 'Relive the Best Runs',
				type: 'top-levels',
				by: 'Level points',
			},
		],
	},
	{
		id: 'recap',
		title: '{year} Unsoaped',
		intro: 'The community results at a glance.',
		theme: 'ink',
		art: 'none',
		blocks: [
			{
				id: 'the-year-unsoaped',
				concept: 84,
				title: '{year} Unsoaped',
				type: 'summary',
				metrics: [
					'Records',
					'Racers',
					'Levels played',
					'Workshop uploads',
					'Community awards',
				],
			},
		],
	},
] satisfies ChapterCopy[]

const playerAwards = communityCopy.flatMap((chapter) =>
	chapter.blocks.flatMap<BlockCopy>((award) => {
		if (award.type !== 'award' || !award.ranking[0]) return []
		return [
			{
				id: `standing-${award.id}`,
				concept: 87,
				type: 'stats',
				awardGroup: chapter.title,
				title: award.title,
				description: award.criteria,
				creatorOnly: chapter.id === 'building-awards',
				metrics: [award.ranking[0], ['Top players', 'percent']],
			},
		]
	}),
)

const playerCopy = [
	{
		id: 'racing',
		title: 'You kept rolling.',
		intro: 'From your first run to your favourite level.',
		theme: 'lime',
		art: 'track',
		pinned: true,
		blocks: [
			{
				id: 'your-year-in-numbers',
				concept: 1,
				title: 'Your Year in Numbers',
				type: 'stats',
				metrics: ['Records', 'Personal Bests', 'World Records', 'Levels played'],
			},
			{
				id: 'your-global-ranking',
				concept: 5,
				title: 'Your Global Ranking',
				type: 'comparison',
				metrics: [
					['Starting rank', 'rank'],
					['Global rank', 'rank'],
					'Starting ranked points',
					'Ranked points',
					'Starting total points',
					'Total points',
				],
			},
			{
				id: 'your-first-race',
				concept: 2,
				title: 'Your First Race',
				type: 'stats',
				metrics: [
					['First run', 'date'],
					['Level', 'text'],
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
					['Level', 'text'],
					['Time', 'milliseconds', 'record'],
				],
			},
			{
				id: 'a-year-behind-the-wheel',
				concept: 4,
				title: 'A Year Behind the Wheel',
				type: 'stats',
				metrics: [['Racing time', 'hours'], 'Active days', 'Levels played'],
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
				id: 'your-favourite-racing-day',
				concept: 9,
				title: 'Your Favourite Racing Day',
				type: 'stats',
				metrics: [['Favourite day', 'text'], 'Records that weekday'],
			},
			{
				id: 'your-racing-streak',
				concept: 8,
				title: 'Your Racing Streak',
				type: 'stats',
				metrics: ['Longest streak days', ['Longest streak dates', 'date-range']],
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
			versionChart,
			{
				id: 'your-favourite-track',
				concept: 10,
				title: 'Your Favourite Levels',
				description: 'Levels you set the most amount of records on.',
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
					['More records', 'percent'],
					['Further travelled', 'percent'],
					['More Apex medals', 'percent'],
					['More competition wins', 'percent'],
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
				metrics: [['Global rank', 'rank'], ['Global rank', 'rank'], 'Places gained'],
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
					'Points gap',
				],
			},
			{
				id: 'every-millisecond-matters',
				concept: 18,
				title: 'Every Millisecond Matters',
				type: 'stats',
				metrics: [['Time saved on PBs', 'milliseconds'], 'Improvements'],
			},
			{
				id: 'your-most-valuable-personal-bests',
				concept: 16,
				title: 'Your Most Valuable Personal Bests',
				type: 'ranking',
				ranking: Array<string>(6).fill('Ranked points'),
			},
			{
				id: 'your-biggest-improvement',
				concept: 19,
				title: 'Your Best Improvement',
				description:
					'Your biggest gap between the slowest and fastest runs submitted on the same level in {year}.',
				type: 'stats',
				metrics: [
					['Level', 'text'],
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
					['Level', 'text'],
					['Off World Record', 'milliseconds'],
				],
			},
			{
				id: 'your-greatest-comeback',
				concept: 21,
				title: 'Your Greatest Comeback',
				type: 'stats',
				metrics: [
					['Level', 'text'],
					['Starting place', 'rank'],
					['Final place', 'rank'],
					'Places gained',
				],
			},
			{
				id: 'your-longest-reign',
				concept: 23,
				title: 'Your Longest Reign',
				type: 'stats',
				metrics: [['Level', 'text'], 'Reign days', ['Started', 'date']],
			},
			{
				id: 'your-world-record-collection',
				concept: 22,
				title: 'Your Leaderboard Placements',
				description: 'Each total includes the previous.',
				type: 'stats',
				metrics: ['World Records', 'Podiums (Top 3)', 'Top 6', 'Top 12'],
			},
		],
	},
	{
		id: 'medals',
		title: 'Your trophy cabinet.',
		intro: 'Every medal, from Bronze to Apex.',
		theme: 'ice',
		art: 'medals',
		blocks: [
			{
				id: 'your-trophy-cabinet',
				concept: 24,
				title: 'Your Trophy Cabinet',
				description: 'Medals earned on Personal Bests set in {year}.',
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
				metrics: [
					['Top Apex percentile', 'percent'],
					['Apex exclusivity', 'percent'],
					'Exclusive',
				],
			},
			{
				id: 'your-longest-apex-reign',
				concept: 28,
				title: 'Your Longest Apex Reign',
				type: 'stats',
				metrics: [['Level', 'text'], 'Exclusive days'],
			},
			{
				id: 'untouchable',
				concept: 29,
				title: 'Untouchable',
				type: 'stats',
				metrics: [
					['Level', 'text'],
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
					['Level', 'text'],
					['Challenger', 'text'],
					['Time to Apex', 'milliseconds'],
				],
			},
			{
				id: 'your-adventure',
				concept: 31,
				title: 'Your Adventure Progress',
				type: 'stats',
				metrics: ['Adventure levels', 'Series', 'Medals', ['Progress', 'percent']],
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
				title: 'How You Drove',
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
					['Level', 'text'],
				],
			},
		],
	},
	{
		id: 'creations',
		title: 'You built it. They raced it.',
		intro: 'The levels you made and the players who made them their favourites.',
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
				description: 'Your levels with the most records in {year}.',
				type: 'top-levels',
				by: 'Records',
			},
			{
				id: 'your-highest-rated-creation',
				concept: 46,
				title: 'Your Highest Rated Levels',
				description: 'Your levels with the highest rating in {year}',
				type: 'top-levels',
				by: 'Rating',
			},
			{
				id: 'your-fan-favourite',
				concept: 44,
				title: 'Your Most Played Levels',
				description: 'Your levels with the most unique racers in {year}.',
				type: 'top-levels',
				by: 'Unique racers',
			},
			{
				id: 'your-creative-journey',
				concept: 42,
				title: 'Levels Published This Year',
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
				metrics: ['Previous-year publications'],
			},
			{
				id: 'your-building-legacy',
				concept: 43,
				title: 'Your Building Legacy',
				type: 'stats',
				metrics: [
					'Records on your levels',
					['Racing time generated', 'hours'],
					['Distance by other racers', 'km'],
				],
			},
			{
				id: 'a-little-love-goes-a-long-way',
				concept: 47,
				title: 'A Little Love Goes a Long Way',
				type: 'chart',
				style: 'ratings',
				unit: 'count',
				points: voteLabels,
			},
			{
				id: 'your-competitive-creations',
				concept: 48,
				title: 'Your Competitive Creations',
				description:
					'Levels selected for Zeepkist Super League or Track of the Day/Week/Month',
				type: 'top-levels',
				by: 'Competitions',
			},
			{
				id: 'your-unbeaten-author-times',
				concept: 49,
				title: 'Your Unbeaten Author Times',
				type: 'top-levels',
				by: 'Gap',
			},
		],
	},
	{
		id: 'building',
		title: 'You built a world.',
		intro: 'A closer look at the blocks you placed.',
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
				metrics: [['Level', 'text'], 'Blocks'],
			},
			{
				id: 'less-is-more',
				concept: 53,
				title: 'Less Is More',
				type: 'stats',
				metrics: [['Level', 'text'], 'Blocks'],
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
				points: [],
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
				metrics: [['Level', 'text'], 'Block types', 'Paints'],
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
				metrics: ['Checkpoints', ['Average per level', 'ratio']],
			},
			{
				id: 'your-inner-engineer',
				concept: 63,
				title: 'Your Inner Engineer',
				type: 'stats',
				metrics: ['Logic blocks', 'Levels using logic', ['Most complex', 'text']],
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
		intro: 'The creators and levels you supported.',
		theme: 'lime',
		art: 'none',
		blocks: [
			{
				id: 'your-favourites',
				concept: 71,
				title: 'Your favourites',
				type: 'stats',
				metrics: ['Levels favourited'],
			},
			{
				id: 'your-contest-votes',
				concept: 71,
				title: 'Your contest votes',
				type: 'stats',
				metrics: ['Votes cast'],
			},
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
				title: 'Your Top Level Creators by ++ Votes',
				type: 'ranking',
				ranking: ['++ votes', '++ votes', '++ votes'],
			},
			{
				id: 'spreading-the-love',
				concept: 69,
				title: 'Your Top Level Creators by Positive Votes',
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
				metrics: ['Tournament entries', 'Victories', 'Podiums', 'Competition levels'],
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
				metrics: ['Submissions', 'Collaborations', 'Selected levels', 'Community votes'],
			},
			{
				id: 'your-level-contest-awards',
				concept: 74,
				title: 'Your Level Contest Awards',
				type: 'stats',
				metrics: ['Layout wins', 'Decoration wins', ['Winning level', 'text']],
			},
			{
				id: 'your-track-of-the-day-journey',
				concept: 75,
				title: 'Your Track of the Day',
				type: 'track',
				series: 2,
			},
			{
				id: 'your-track-of-the-week-journey',
				concept: 76,
				title: 'Your Track of the Week',
				type: 'track',
				series: 0,
			},
			{
				id: 'your-track-of-the-month-journey',
				concept: 77,
				title: 'Your Track of the Month',
				type: 'track',
				series: 1,
			},
			{
				id: 'your-finest-competitive-moment',
				concept: 78,
				title: 'Your Finest Competitive Moment',
				type: 'stats',
				metrics: [
					['Closest victory', 'milliseconds'],
					['Event', 'text'],
					['Level', 'text'],
				],
			},
		],
	},
	{
		id: 'personality',
		title: 'Hall of Fame.',
		intro: 'See how you ranked among players in each community award.',
		theme: 'orange',
		art: 'none',
		blocks: [
			...playerAwards,
			{
				id: 'your-year-compared',
				concept: 88,
				title: 'Your Year Compared',
				type: 'comparison',
				metrics: [
					['Racing hours vs typical racer', 'ratio'],
					['Blocks vs average creator', 'ratio'],
					['Unique levels vs community median', 'ratio'],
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
				ranking: [],
				metrics: ['Awards won'],
			},
			{
				id: 'your-podium-finishes',
				concept: 81,
				title: 'Your Podium Finishes',
				type: 'ranking',
				ranking: [],
				metrics: ['Second places', 'Third places'],
			},
			{
				id: 'your-near-misses',
				concept: 82,
				title: 'Your Near Misses',
				type: 'ranking',
				ranking: [],
				metrics: [['Master Builder place', 'rank'], 'Blocks short of podium'],
			},
		],
	},
	{
		id: 'recap',
		title: '{year} Unsoaped',
		intro: 'Your snapshot at a glance.',
		theme: 'ink',
		art: 'none',
		blocks: [
			{
				id: 'your-year-unsoaped',
				concept: 94,
				title: '{year} Unsoaped',
				type: 'summary',
				metrics: [
					'Levels played',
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

type StoryView = ReturnType<typeof storyViewSchema.parse>
type Presenter = (snapshot: UnsoapedSnapshot) => StoryView
export function presenter(context: Context): Presenter {
	return function presentUnsoaped(snapshot: UnsoapedSnapshot): StoryView {
		const { chapters, entity } = presentation({ ...context, year: snapshot.community.year })
		const { community, player } = snapshot
		const personal = presentation({ ...context, year: player.year, player: true })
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
				chapters: personal.chapters(playerCopy, player),
				player: {
					name: entity(player.steamId),
					steamId: player.steamId,
					eligiblePublications: player.eligiblePublications,
				},
			},
		})
	}
}

export function renderRecap(
	context: Context,
	document: UnsoapedSnapshot['community'],
	steamId?: string,
): UnsoapedStory {
	const names = steamId ? { ...context.names } : context.names
	const { chapters } = presentation({ ...context, names, year: document.year, player: !!steamId })
	const { schemaVersion, year, through } = document
	const common = { schemaVersion, year, through }
	if (!steamId)
		return communitySchema.parse({
			...common,
			story: 'community',
			chapters: chapters(communityCopy, document),
		})
	const values = { ...document.values }
	const awards = playerAwards
		.flatMap((award) => {
			const data = values[award.id]
			if (
				!data ||
				award.type !== 'stats' ||
				typeof data[2] !== 'number' ||
				typeof data[0] !== 'number' ||
				typeof data[1] !== 'number'
			)
				return []
			const metric = award.metrics[0]
			if (!metric) return []
			names[award.id] = award.title
			return [{ award, metric, place: data[2], score: data[0], percentile: data[1] }]
		})
		.sort((a, b) => a.percentile - b.percentile)
	const custom = new Map<string, BlockCopy>()
	function awardRows(
		id: string,
		concept: number,
		title: string,
		selected: typeof awards,
		metrics: string[] = [],
		counts: number[] = [],
	): void {
		if (!selected.length) return
		custom.set(id, {
			id,
			concept,
			title,
			type: 'ranking',
			ranking: selected.map((a) => a.metric),
			metrics,
		})
		values[id] = [...selected.flatMap((a) => [a.award.id, a.place, a.score]), ...counts]
	}
	const wins = awards.filter((a) => a.place === 1)
	const podiums = awards.filter((a) => a.place === 2 || a.place === 3)
	awardRows(
		'your-community-awards',
		80,
		'Your Community Awards',
		wins,
		['Awards won'],
		[wins.length],
	)
	awardRows(
		'your-podium-finishes',
		81,
		'Your Podium Finishes',
		podiums,
		['Second places', 'Third places'],
		[podiums.filter((a) => a.place === 2).length, podiums.filter((a) => a.place === 3).length],
	)
	awardRows(
		'your-near-misses',
		82,
		'Your Near Misses',
		awards.filter((a) => a.place > 3 && a.place <= 5),
	)
	const recap = values['your-year-unsoaped']
	const personality = awards.find((a) => !a.award.creatorOnly) ?? awards[0]
	const raced = Number(recap?.[1] ?? values['your-year-in-numbers']?.[0]) > 0
	if (recap && raced && personality)
		values['your-year-unsoaped'] = [...recap.slice(0, 5), personality.award.id]
	if (recap && !raced) {
		const options = [
			['you-built-it-they-raced-it', 'Publications'],
			['your-voting-fingerprint', 'Votes cast'],
			['your-favourites', 'Levels favourited'],
			['your-contest-votes', 'Contest votes'],
			['your-competitive-year', 'Tournament entries'],
			['your-level-contest-journey', 'Submissions'],
		] as const
		const metrics: MetricCopy[] = []
		const counts: Value[] = []
		for (const [id, label] of options) {
			const data = values[id]
			if (!data) continue
			const n =
				id === 'your-voting-fingerprint'
					? data.reduce<number>((sum, x) => sum + Number(x), 0)
					: Number(data[0])
			if (n) {
				metrics.push(label)
				counts.push(n)
			}
		}
		metrics.push('Awards', ['Top percentile', 'percent'], ['Personality', 'text'])
		counts.push(recap[3] ?? null, recap[4] ?? null, personality?.award.id ?? null)
		values['your-year-unsoaped'] = counts
		custom.set('your-year-unsoaped', {
			id: 'your-year-unsoaped',
			type: 'summary',
			concept: 94,
			title: '{year} Unsoaped',
			metrics,
		})
	}
	const copy = playerCopy.map((c) => ({
		...c,
		blocks: c.blocks.map((b) => custom.get(b.id) ?? b),
	}))
	return playerSchema.parse({
		...common,
		story: 'player',
		player: {
			steamId,
			name: context.names[steamId] || steamId,
			eligiblePublications: values['you-built-it-they-raced-it']?.[0] ?? 0,
		},
		chapters: chapters(copy, { ...document, values }),
	})
}
