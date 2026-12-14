import { z } from 'zod'

export const steamIdSchema = z.string().regex(/^[0-9]{17}$/)

const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const value = z.union([z.number(), key, z.null()])
const values = z.record(key, z.array(value))
const document = z.strictObject({
	schemaVersion: z.literal(2),
	year: z.number().int().min(2000).max(9999),
	through: z.iso.date(),
	values,
})

export const fixtureSchema = z.strictObject({
	community: document,
	player: document.extend({
		steamId: steamIdSchema,
		eligiblePublications: z.number().int().nonnegative(),
	}),
})

export type UnsoapedSnapshot = z.infer<typeof fixtureSchema>
