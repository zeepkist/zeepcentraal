import { z } from 'zod'

import { steamIdSchema } from '../../../shared/unsoaped/schema'
import { playlistLevel } from '../../../shared/unsoaped/stored'
import { validTournamentSlug } from '../../utils/tournament'

const eventLink = z.string().refine((path) => {
	const match = /^\/(totd|totw|totm)\/([^/]+)$/.exec(path)
	return (
		!!match &&
		validTournamentSlug(match[1] === 'totd' ? 2 : match[1] === 'totw' ? 0 : 1, match[2] ?? '')
	)
})

const resultLink = eventLink.or(
	z.string().regex(/^\/super-league\/season-\d+\/round-\d+\/level-\d+$/),
)
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const label = z.string().min(1)
const number = z.number()
const count = number.int().nonnegative()
const entityLink = z
	.string()
	.regex(/^\/(?:level\/[A-F0-9]{32}|record\/[1-9][0-9]*|user\/[0-9]{17})$/)
	.optional()
const metric = z.discriminatedUnion('unit', [
	z.strictObject({ label, unit: z.literal('record-time'), value: number, deltaFrom: number }),
	z.strictObject({
		label,
		unit: z.enum([
			'count',
			'block-id',
			'rank',
			'percent',
			'milliseconds',
			'seconds',
			'hours',
			'years',
			'km',
			'km/h',
			'ratio',
		]),
		value: number,
		to: entityLink,
	}),
	z.strictObject({ label, unit: z.literal('date'), value: z.iso.date() }),
	z.strictObject({
		label,
		unit: z.literal('text'),
		value: label,
		to: entityLink.or(resultLink),
		image: z.url().optional(),
	}),
	z.strictObject({
		label,
		unit: z.literal('date-range'),
		value: z.tuple([z.iso.date(), z.iso.date()]),
	}),
])
const metrics = z.array(metric).min(1)
const ranking = z
	.array(
		z.strictObject({
			name: label,
			to: entityLink,
			image: z.url().optional(),
			place: count.min(1),
			blockId: count.optional(),
			result: metric,
		}),
	)
	.min(1)
const blockFields = {
	id: slug,
	concept: count.min(1).max(94),
	awardGroup: label.optional(),
	title: label,
	description: label.optional(),
	image: label.optional(),
	creatorOnly: z.boolean().optional(),
}
const block = z.discriminatedUnion('type', [
	z.strictObject({ ...blockFields, type: z.literal('stats'), metrics }),
	z.strictObject({ ...blockFields, type: z.literal('summary'), metrics }),
	z.strictObject({ ...blockFields, type: z.literal('comparison'), metrics }),
	z.strictObject({
		...blockFields,
		type: z.literal('chart'),
		style: z.enum([
			'bars',
			'line',
			'calendar',
			'versions',
			'paints',
			'wheels',
			'months',
			'ratings',
			'funnel',
		]),
		unit: z.enum(['count', 'percent', 'seconds', 'km']),
		points: z.array(z.strictObject({ label, value: number.nonnegative() })).min(1),
		metrics: metrics.optional(),
		ranking: z
			.strictObject({ title: label, description: label.optional(), rows: ranking })
			.optional(),
	}),
	z.strictObject({
		...blockFields,
		type: z.literal('ranking'),
		ranking,
		metrics: metrics.optional(),
	}),
	z.strictObject({ ...blockFields, type: z.literal('award'), criteria: label, ranking }),
	z.strictObject({
		...blockFields,
		type: z.literal('preview'),
		ranked: z.literal(true).optional(),
		metrics: metrics.optional(),
		kind: z.enum(['tracks', 'players', 'events', 'ghosts', 'seasons']),
		items: z
			.array(
				z.strictObject({
					title: label,
					author: label.optional(),
					event: eventLink.optional(),
					image: z.url().optional(),
					to: entityLink
						.or(resultLink)
						.or(
							z
								.string()
								.regex(
									/^\/(?:totd\/overall\/\d{4}-(?:0[1-9]|1[0-2])|totw\/overall\/\d{4}-(?:winter|spring|summer|autumn)|totm\/overall\/\d{4})$/,
								),
						),
					panels: z.array(z.strictObject({ label, metrics })).min(1),
					live: z
						.string()
						.regex(
							/^\/(?:totd|totw|totm|super-league|level\/[A-F0-9]{32}|record\/[1-9][0-9]*)$/,
						)
						.optional(),
				}),
			)
			.min(1),
		rankedPlaylist: z.array(playlistLevel).min(1).optional(),
		playlist: z.array(playlistLevel).min(1).optional(),
	}),
])
const chapter = z.strictObject({
	id: slug,
	title: label,
	intro: label,
	theme: z.enum(['lime', 'ink', 'violet', 'ice', 'orange', 'pink']),
	art: z.enum(['track', 'speed', 'medals', 'blocks', 'podium', 'none']),
	pinned: z.boolean().optional(),
	creatorOnly: z.boolean().optional(),
	blocks: z.array(block).min(1),
})
const documentFields = {
	schemaVersion: z.literal(2),
	year: count.min(2000).max(9999),
	through: z.iso.date(),
	chapters: z.array(chapter).min(1),
}

export const communitySchema = z.strictObject({
	...documentFields,
	story: z.literal('community'),
})
export const playerSchema = z.strictObject({
	...documentFields,
	story: z.literal('player'),
	player: z.strictObject({ name: label, steamId: steamIdSchema, eligiblePublications: count }),
})
export const storyViewSchema = z.strictObject({ community: communitySchema, player: playerSchema })

export type UnsoapedStory = z.infer<typeof communitySchema> | z.infer<typeof playerSchema>
export type UnsoapedBlock = z.infer<typeof block>
export type UnsoapedRanking = z.infer<typeof ranking>
export type UnsoapedMetric = z.infer<typeof metric>
export type UnsoapedChapter = z.infer<typeof chapter>

function awardPercentile(block: UnsoapedBlock): number | undefined {
	const metric = block.type === 'stats' ? block.metrics[1] : undefined
	return metric?.unit === 'percent' ? metric.value : undefined
}

function orderAwardGroups(blocks: UnsoapedBlock[]): UnsoapedBlock[] {
	const ordered: UnsoapedBlock[] = []
	for (let start = 0; start < blocks.length;) {
		const group = blocks[start]?.awardGroup
		let end = start + 1
		while (group && blocks[end]?.awardGroup === group) end++
		const section = blocks.slice(start, end)
		if (group) section.sort((a, b) => (awardPercentile(b) ?? -1) - (awardPercentile(a) ?? -1))
		ordered.push(...section)
		start = end
	}
	return ordered
}

export function storyChapters(story: UnsoapedStory): UnsoapedChapter[] {
	const creator = story.story === 'player' && story.player.eligiblePublications > 0
	return story.chapters
		.map((chapter) => {
			if (!creator && chapter.creatorOnly) {
				return {
					...chapter,
					creatorOnly: false,
					blocks: chapter.blocks.filter(
						(block) => block.id === 'your-competitive-creations',
					),
				}
			}
			const visible = creator
				? chapter
				: { ...chapter, blocks: chapter.blocks.filter((block) => !block.creatorOnly) }
			return visible.id === 'personality'
				? {
						...visible,
						blocks: orderAwardGroups(visible.blocks),
					}
				: visible
		})
		.filter((chapter) => chapter.blocks.length > 0)
}
