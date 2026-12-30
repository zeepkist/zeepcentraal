import { defineEventHandler } from 'nuxt/server'

import { fetchAuthenticatedBackend } from '../../utils/backend'
import { assertSameOrigin } from '../../utils/request'
import { readBoundedJson } from '../../utils/zslAdmin'

export default defineEventHandler(async (event) => {
	assertSameOrigin(event)
	event.res.headers.set('cache-control', 'private, no-store')
	const body = await readBoundedJson(event.req, 2048)
	return fetchAuthenticatedBackend(event, '/admin/privacy', { method: 'POST', body })
})
