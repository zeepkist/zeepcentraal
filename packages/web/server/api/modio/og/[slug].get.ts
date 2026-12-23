import { createError, defineEventHandler, getRouterParam } from 'nuxt/server'

import { normalizeModSlug } from '../../../../app/utils/modExplorer'
import { findModBySlug, mapModioCover } from '../../../utils/modio'
import { assertSameOrigin } from '../../../utils/request'

export default defineEventHandler(async (event) => {
	assertSameOrigin(event)
	const slug = normalizeModSlug(getRouterParam(event, 'slug', { decode: true }))
	const mod = slug ? await findModBySlug(slug) : null
	if (!mod) throw createError({ status: 404, statusText: 'Mod not found' })
	return mapModioCover(mod)
})
