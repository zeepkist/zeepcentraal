import { Zc_UnsoapedDocument } from '@zeepkist/graphql/generated'
import { createError, defineEventHandler, getQuery } from 'nuxt/server'
import { fetchGraphql } from '../utils/graphql'

export default defineEventHandler(async (event) => {
	const { year, steamId } = getQuery(event)
	if (
		(year !== undefined && (typeof year !== 'string' || !/^\d{4}$/.test(year))) ||
		(steamId !== undefined && (typeof steamId !== 'string' || !/^\d{17}$/.test(steamId)))
	) {
		throw createError({ status: 404, statusText: 'Recap unavailable' })
	}
	const { unsoapedRecap: raw } = await fetchGraphql(Zc_UnsoapedDocument, {
		year: year ? Number(year) : undefined,
		steamId,
	})
	// PostGraphile serializes JSONB as text when dynamic JSON is disabled.
	const unsoapedRecap: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw
	if (
		!unsoapedRecap ||
		typeof unsoapedRecap !== 'object' ||
		!('stats' in unsoapedRecap) ||
		!unsoapedRecap.stats
	)
		throw createError({ status: 404, statusText: 'Recap unavailable' })
	return unsoapedRecap
})
