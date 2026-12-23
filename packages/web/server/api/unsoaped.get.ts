import { Zc_UnsoapedDocument } from '@zeepkist/graphql/generated'
import { createError, defineEventHandler, getQuery } from 'nuxt/server'

import { storedRecap } from '../../shared/unsoaped/stored'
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
	let recap: unknown = raw
	try {
		if (typeof raw === 'string') recap = JSON.parse(raw)
	} catch {
		throw createError({ status: 502, statusText: 'Invalid recap payload' })
	}
	if (recap == null || (typeof recap === 'object' && 'stats' in recap && recap.stats === null))
		throw createError({ status: 404, statusText: 'Recap unavailable' })
	const result = storedRecap.safeParse(recap)
	if (!result.success) throw createError({ status: 502, statusText: 'Invalid recap payload' })
	return result.data
})
