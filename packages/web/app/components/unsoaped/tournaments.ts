import { z } from 'zod'

import type { UnsoapedSnapshot } from '../../../shared/unsoaped/schema'
import { formatTournamentDelta, formatTournamentTime, tournamentPath } from '../../utils/tournament'
import { currentTournamentSeason, tournamentSeasonName } from '../../utils/tournamentSeason'
import { formatAwardMetric, formatMetric } from './format'
import type { UnsoapedBlock, UnsoapedMetric, UnsoapedRanking } from './story-schema'

type Values = UnsoapedSnapshot['community']['values']
type Names = Record<string, string>
const n = z.number()
const text = z.string()
const standing = z.tuple([n, text, n, n, n, n])
const schedule = z.tuple([n, n])
const result = z.tuple([n, n, text, n, n.nullable(), n.nullable()])
const journey = z.tuple([n, text, n, n, n, n.nullable(), n.nullable(), n, n, n, n])
const creator = z.tuple([n, text, n, n])
const round = z.tuple([n, text, n, text, n, n, text.nullable()])
const finish = z.tuple([text, n, text, n, text, text])
const podium = z.tuple([n, n, n, text, n, n])
const personal = z.tuple([n, n, n, n, n, n, n])
const eventFinish = z.tuple([
	n,
	text,
	z.iso.date(),
	text.nullable(),
	text.nullable(),
	n,
	n,
	n,
	n,
	n,
])
type Preview = Extract<UnsoapedBlock, { type: 'preview' }>

export function trackResults(
	block: Pick<UnsoapedBlock, 'id' | 'title' | 'concept'> & { series: 0 | 1 | 2 },
	values: Values,
	names: Names,
	images: Names,
	year: number,
): UnsoapedBlock[] {
	const type = block.series
	const personalView = block.id.startsWith('your-')
	const slides = new Map<number, Preview>()
	function metrics(month: number, live: number): UnsoapedMetric[] {
		const season = currentTournamentSeason(type, new Date(Date.UTC(year, month - 1, 1)))
		const quarter = type === 2 ? season.quarter + 1 : 0
		let slide = slides.get(quarter)
		if (!slide) {
			slide = {
				id: `${block.id}-seasons${quarter ? `-q${quarter}` : ''}`,
				title:
					block.title +
					(personalView ? ' Standings' : ' Podiums') +
					(quarter ? ` · ${tournamentSeasonName(season.quarter)}` : ''),
				concept: block.concept,
				type: 'preview',
				kind: 'seasons',
				items: [],
			}
			slides.set(quarter, slide)
		}
		const to = tournamentPath(type, `overall/${season.slug}`)
		const existing = slide.items.find((item) => item.to === to)?.panels[0]
		if (existing) return existing.metrics
		const title =
			type === 2
				? season.start.toLocaleString('en-GB', {
						month: 'long',
						year: 'numeric',
						timeZone: 'UTC',
					})
				: type === 0
					? `${tournamentSeasonName(season.quarter)} ${year}`
					: String(year)
		const metrics: UnsoapedMetric[] = []
		slide.items.push({
			title,
			to,
			panels: [{ label: live ? 'Provisional' : 'Final', metrics }],
		})
		return metrics
	}
	if (personalView) {
		for (const [kind, month, live, rank, points, events, total] of rows(
			values['player-track-seasons'],
			personal,
		)) {
			if (kind !== type) continue
			metrics(month, live).push(
				{ label: 'Rank', unit: 'rank', value: rank },
				{ label: 'Ranked players', unit: 'count', value: total },
				{
					label: 'Percentile',
					unit: 'text',
					value: formatAwardMetric(
						{ label: 'Percentile', unit: 'percent', value: (100 * rank) / total },
						true,
					),
				},
				{ label: 'Points', unit: 'count', value: points },
				{ label: 'Events played', unit: 'count', value: events },
			)
		}
	} else {
		for (const [kind, month, live, id, rank, points] of rows(
			values['track-season-podiums'],
			podium,
		)) {
			if (kind !== type) continue
			metrics(month, live).push(
				racer(names, id, `#${rank} · ${points.toLocaleString('en-GB')} points`),
			)
		}
	}
	const blocks: UnsoapedBlock[] = [...slides.values()]
	if (personalView) {
		const items: Preview['items'] = []
		for (const [kind, slug, date, hash, author, place, entrants, time, points, fastest] of rows(
			values['player-track-finishes'],
			eventFinish,
		)) {
			if (kind !== type) continue
			const percent = formatAwardMetric(
				{ label: 'Percentile', unit: 'percent', value: (100 * place) / entrants },
				true,
			)
			items.push({
				title: (hash && names[hash]) || slug,
				image: hash ? images[hash] : undefined,
				author: author || undefined,
				to: hash ? `/level/${hash.toUpperCase()}` : undefined,
				event: tournamentPath(type, slug),
				panels: [
					{
						label: formatMetric({ label: 'Event date', unit: 'date', value: date }),
						metrics: [
							{
								label: percent,
								unit: 'text',
								value: `#${place} of ${entrants.toLocaleString('en-GB')}`,
							},
							{
								label: 'Finish time',
								unit: 'text',
								value: formatTournamentTime(time),
							},
							{ label: 'Points', unit: 'count', value: points },
							{
								label: 'Gap to first',
								unit: 'text',
								value: formatTournamentDelta(time, fastest) ?? '+0.000',
							},
						],
					},
				],
			})
		}
		if (items.length)
			blocks.push({
				id: `${block.id}-best-results`,
				title: `${block.title.replace('Your ', 'Your Best ')} Results`,
				concept: block.concept,
				type: 'preview',
				kind: 'tracks',
				items,
			})
	}
	return blocks
}

// The stored arrays are flat so the batch query can resolve all names and images.
function rows<T extends z.ZodTuple>(data: Values[string] = [], schema: T) {
	const size = schema.def.items.length
	const result: z.output<T>[] = []
	for (let i = 0; i < data.length; i += size) result.push(schema.parse(data.slice(i, i + size)))
	return result
}

function player(names: Names, id: string) {
	return { name: names[id] ?? id, to: `/user/${id}` }
}

function racer(names: Names, id: string, label: string): UnsoapedMetric {
	const { name, to } = player(names, id)
	return { label, unit: 'text', value: name, to }
}

function seasonStatus(played: number, scheduled: number) {
	return played < scheduled
		? `Season in progress. ${played} of ${scheduled} rounds completed.`
		: `Final standings after ${played} rounds.`
}

export function playerSeasons(values: Values): UnsoapedBlock[] {
	const blocks: UnsoapedBlock[] = []
	const results = rows(values['player-league-rounds'], result)
	for (const [
		id,
		season,
		played,
		scheduled,
		rounds,
		points,
		place,
		best,
		average,
		wins,
		podiums,
	] of rows(values['player-league-seasons'], journey)) {
		const metrics: UnsoapedMetric[] = [
			{ label: 'Rounds entered', unit: 'count', value: rounds },
		]
		if (points) metrics.push({ label: 'Season points', unit: 'count', value: points })
		if (place)
			metrics.push({
				label: played < scheduled ? 'Current place' : 'Championship place',
				unit: 'rank',
				value: place,
			})
		blocks.push({
			id: `your-super-league-journey-${id}`,
			concept: 71,
			type: 'stats',
			title: `Your Super League Journey in ${season}`,
			description: seasonStatus(played, scheduled),
			metrics,
		})
		const highlights: UnsoapedMetric[] = [
			{ label: 'Best round place', unit: 'rank', value: best },
			{ label: 'Average place', unit: 'rank', value: average },
		]
		if (wins) highlights.push({ label: 'Victories', unit: 'count', value: wins })
		if (podiums) highlights.push({ label: 'Podiums', unit: 'count', value: podiums })
		blocks.push({
			id: `your-super-league-highlights-${id}`,
			concept: 72,
			type: 'stats',
			title: `Your ${season} Highlights`,
			metrics: highlights,
		})
		const entered = results.filter(([seasonId]) => seasonId === id)
		if (entered.length)
			blocks.push({
				id: `super-league-${id}-rounds`,
				concept: 72,
				title: `Your ${season} Rounds`,
				type: 'preview',
				kind: 'events',
				items: entered.map(([, number, name, position, score, levels]) => {
					const metrics: UnsoapedMetric[] = [
						{ label: 'Position', unit: 'rank', value: position },
					]
					if (score) metrics.push({ label: 'Points earned', unit: 'count', value: score })
					if (levels)
						metrics.push({ label: 'Levels played', unit: 'count', value: levels })
					return { title: name, panels: [{ label: `Round ${number}`, metrics }] }
				}),
			})
	}
	return blocks
}

export function seasonHighlights(values: Values, names: Names, year: number): UnsoapedBlock[] {
	const scheduled = new Map(rows(values['league-schedule'], schedule))
	const standings = rows(values['league-standings'], standing)
	const creators = rows(values['league-creators'], creator)
	const rounds = rows(values['league-rounds'], round)
	const blocks: UnsoapedBlock[] = []
	for (const season of new Set(rounds.map(([id]) => id))) {
		const played = rounds.filter(([id]) => id === season)
		const label = played[0]?.[1]
		const total = scheduled.get(season)
		const prefix = `super-league-${season}`
		const leaders = standings.filter(([id]) => id === season)
		const first = leaders[0]
		if (first) {
			const metrics: UnsoapedMetric[] = [
				{ label: 'Rounds', unit: 'count', value: played.length },
				{
					label: 'Levels played',
					unit: 'count',
					value: played.reduce((sum, r) => sum + r[4], 0),
				},
				{ label: 'Leader’s round wins', unit: 'count', value: first[4] },
				{ label: 'Leader’s podiums', unit: 'count', value: first[5] },
			]
			blocks.push({
				id: prefix,
				concept: 34,
				title: `${label} Highlights`,
				type: 'ranking',
				description: total
					? seasonStatus(played.length, total)
					: `Points from Super League rounds played in ${year} only.`,
				ranking: leaders.map(([, sid, place, points]) => ({
					...player(names, sid),
					place,
					result: {
						label: total ? 'Season points' : 'Round points',
						unit: 'count',
						value: points,
					},
				})),
				metrics,
			})
		}
		const ranking: UnsoapedRanking = creators
			.filter(([id]) => id === season)
			.map(([, sid, place, picks]) => ({
				...player(names, sid),
				place,
				result: { label: 'Levels picked', unit: 'count', value: picks },
			}))
		if (ranking.length)
			blocks.push({
				id: `${prefix}-creators`,
				concept: 34,
				title: `${label} Creators`,
				type: 'ranking',
				description: total
					? 'Creators with the most levels played this season.'
					: `Creators with the most levels played in ${year}.`,
				ranking,
			})
		blocks.push({
			id: `${prefix}-rounds`,
			concept: 34,
			title: `${label} Rounds`,
			type: 'preview',
			kind: 'events',
			items: played.map(([, , number, name, levels, entrants, winner]) => ({
				title: name,
				panels: [
					{
						label: `Round ${number}`,
						metrics: [
							{ label: 'Levels played', unit: 'count', value: levels },
							{ label: 'Competitors', unit: 'count', value: entrants },
							...(winner ? [racer(names, winner, 'Round winner')] : []),
						],
					},
				],
			})),
		})
	}
	return blocks
}

export function tournamentMargins(values: Values, names: Names, images: Names): UnsoapedBlock[] {
	const blocks: UnsoapedBlock[] = []
	const labels = ['Track of the Week', 'Track of the Month', 'Track of the Day', 'ZSL']
	for (const [key, id, title] of [
		['closest-tournament-finishes', 'down-to-the-millisecond', 'Down to the Millisecond'],
		['largest-tournament-margins', 'largest-tournament-margins', 'Largest Winning Margins'],
	] as const) {
		const finishes = rows(values[key], finish)
		if (!finishes.length) continue
		blocks.push({
			id,
			title,
			concept: 40,
			type: 'preview',
			kind: 'events',
			ranked: true,
			description:
				key === 'closest-tournament-finishes'
					? 'The closest finishes across ZSL, Track of the Day, Track of the Week and Track of the Month.'
					: 'The biggest gaps between first and second place.',
			items: finishes.map(([hash, series, event, gap, winner, runner]) => ({
				title: names[hash] ?? hash,
				to: `/level/${hash.toUpperCase()}`,
				image: images[hash],
				panels: [
					{
						label: `${labels[series]} ${event}`,
						metrics: [
							{ label: 'Winning margin', unit: 'milliseconds', value: gap },
							racer(names, winner, 'First place'),
							racer(names, runner, 'Second place'),
						],
					},
				],
			})),
		})
	}
	return blocks
}
