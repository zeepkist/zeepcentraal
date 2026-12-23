import { getRefreshableWebSession, getWebSession } from '@zeepkist/database/services'
import { Zc_LevelVoteEligibilityDocument } from '@zeepkist/graphql/generated'
import {
	createError,
	defineEventHandler,
	getRequestHeader,
	readBody,
	setResponseStatus,
} from 'nuxt/server'

import { mergeRequestCookies } from '../../../app/utils/requestCookies'
import { fetchAuthenticatedBackend, refreshWebAuth } from '../../utils/backend'
import { fetchGraphql } from '../../utils/graphql'
import { assertSameOrigin } from '../../utils/request'
import { resolveVerifiedSession } from '../../utils/session'

export default defineEventHandler(async (event) => {
	assertSameOrigin(event)
	event.res.headers.set('cache-control', 'private, no-store')
	const body = await readBody<{ hash?: unknown; value?: unknown } | null>(event)
	const hash = body?.hash
	const value = body?.value
	if (
		typeof hash !== 'string' ||
		!/^[0-9A-F]{32}$/.test(hash) ||
		typeof value !== 'number' ||
		!Number.isInteger(value) ||
		value < -2 ||
		value > 2
	)
		throw createError({ status: 400, statusText: 'Invalid level rating' })

	let cookieHeader = getRequestHeader(event, 'cookie')
	const { session } = await resolveVerifiedSession(
		cookieHeader,
		getWebSession,
		getRefreshableWebSession,
		async () => {
			const refreshed = await refreshWebAuth(event)
			cookieHeader = mergeRequestCookies(cookieHeader, refreshed.cookies)
			return cookieHeader
		},
	)
	if (!session) throw createError({ status: 401, statusText: 'Authentication required' })

	const { levelByXxHash: level } = await fetchGraphql(Zc_LevelVoteEligibilityDocument, {
		hash,
		userId: session.id,
	})
	if (!level?.publiclyVisible || !level.personalBestGlobals.nodes.length)
		throw createError({ status: 403, statusText: 'A personal best is required to vote' })

	await fetchAuthenticatedBackend(event, '/vote/submit', {
		method: 'POST',
		cookieHeader,
		body: { Hash: hash, Value: value },
	})
	setResponseStatus(event, 204)
})
