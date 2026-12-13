import { z } from 'zod'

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
export const storedRecap = z.object({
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
