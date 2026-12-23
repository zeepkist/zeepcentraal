import { createError, defineEventHandler, getQuery, getRouterParam } from 'nuxt/server'

import type { ModDetailResponse } from '../../../../app/types/mod'
import { normalizeModSlug } from '../../../../app/utils/modExplorer'
import {
	findModBySlug,
	mapModioDetail,
	mapModioMod,
	MODIO_GAME_ID,
	type ModioListResponse,
	type ModioMod,
	requestModio,
} from '../../../utils/modio'
import { assertSameOrigin } from '../../../utils/request'

export default defineEventHandler(async (event): Promise<ModDetailResponse> => {
	assertSameOrigin(event)
	const slug = normalizeModSlug(getRouterParam(event, 'slug', { decode: true }))
	if (!slug) throw createError({ status: 404, statusText: 'Mod not found' })

	const mod = await findModBySlug(slug)
	if (!mod) throw createError({ status: 404, statusText: 'Mod not found' })

	const query = getQuery(event)
	const dependencies =
		query.dependencies === 'true'
			? await requestModio<ModioListResponse<ModioMod>>(
					`v1/games/${MODIO_GAME_ID}/mods/${mod.id}/dependencies`,
					{ recursive: false, _limit: 100 },
				)
			: null

	return {
		mod: mapModioDetail(mod),
		dependencies: (dependencies?.data ?? [])
			.filter((dependency) => dependency.status === 1 && dependency.visible === 1)
			.map(mapModioMod),
	}
})
