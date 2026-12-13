import { z } from 'zod'
import ids from '../../../shared/unsoaped/ids.json'
import { normaliseOgImageUrl } from '../../utils/ogImage'
import { renderRecap } from './story-content'

const dictionary = z.record(z.string(), z.string())
const series = z.array(z.union([z.string(), z.number(), z.null()]))
const track = z.object({
	name: z.string(),
	author: z.string(),
	authorSteamId: z.string(),
	image: z.string(),
	event: z.string(),
	eventType: z.string(),
	entrants: z.number(),
	workshopId: z.number(),
	uid: z.string(),
	to: z.string(),
})
const stored = z.object({
	year: z.number().int(),
	stats: z.object({
		v: z.literal(1),
		through: z.iso.date().optional(),
		d: z.record(z.string(), series),
		n: z.string().optional(),
		e: dictionary.default({}),
		i: dictionary.default({}),
		t: z.array(track).default([]),
	}),
})
const keys = new Map(Object.entries(ids).map(([key, id]) => [id, key]))
export function decodeRecap(input: unknown, steamId?: string) {
	const { year, stats } = stored.parse(input)
	const values: Record<string, z.infer<typeof series>> = {}
	const names = stats.e
	names.events = 'Track Tournaments'
	const images: Record<string, string> = {}
	for (const [id, value] of Object.entries(stats.i)) {
		const image = normaliseOgImageUrl(value)
		if (image) images[id] = image.startsWith('/') ? 'https://zeepki.st' + image : image
	}
	for (const t of stats.t) t.image = normaliseOgImageUrl(t.image) ?? ''
	const versions: string[] = []
	if (steamId) names[steamId] = stats.n || steamId
	for (const [code, data] of Object.entries(stats.d)) {
		const id = Number(code)
		const key = keys.get(Math.abs(id))
		if (!key) continue
		if (key === 'gtr-versions') {
			const counts: number[] = []
			for (let i = 0; i < data.length; i += 2) {
				versions.push(z.string().parse(data[i]))
				counts.push(z.number().parse(data[i + 1]))
			}
			values[key] = counts
			continue
		}
		for (const entry of data) {
			if (typeof entry !== 'string' || names[entry]) continue
			if (/^m\d+$/.test(entry))
				names[entry] = new Date(Date.UTC(year, Number(entry.slice(1)) - 1)).toLocaleString(
					'en-GB',
					{ month: 'long', timeZone: 'UTC' },
				)
			else if (/^w[1-7]$/.test(entry))
				names[entry] =
					['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][
						Number(entry.slice(1)) - 1
					] ?? entry
			else if (/^b\d+(p\d+)?$/.test(entry))
				names[entry] = entry.replace('b', 'Block #').replace('p', ' + Paint #')
			else if (/^p\d+$/.test(entry)) names[entry] = 'Paint #' + entry.slice(1)
			else if (!/^\d{17}$|^[a-f0-9]{32}$/.test(entry))
				names[entry] = entry.charAt(0).toUpperCase() + entry.slice(1)
		}
		values[id < 0 ? 'standing-' + key : key] = data
	}
	const story = renderRecap(
		{ names, images, versions, tracks: stats.t },
		{ year, schemaVersion: 2, through: stats.through ?? year + '-12-31', values },
		steamId,
	)
	return { story, tracks: stats.t }
}
