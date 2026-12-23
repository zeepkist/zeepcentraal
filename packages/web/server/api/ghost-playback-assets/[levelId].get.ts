import { Zc_RecordLevelGeometryDocument } from '@zeepkist/graphql/generated'
import {
	createError,
	defineEventHandler,
	getRequestIP,
	getRequestURL,
	getRouterParam,
	useRuntimeConfig,
} from 'nuxt/server'

import { parseLevelGeometryBlocks } from '../../../app/utils/ghostLevelGeometry'
import { fetchGraphql } from '../../utils/graphql'
import { requireProtectedMeshAccess } from '../../utils/protectedMeshAccess'
import {
	buildProtectedLevelMeshBundle,
	protectedMeshBundleCacheKey,
	protectedMeshCorpusDigest,
} from '../../utils/protectedMeshCorpus'
import { assertSameOrigin } from '../../utils/request'

export default defineEventHandler(async (event) => {
	assertSameOrigin(event)
	const localDevelopment =
		import.meta.dev &&
		getRequestURL(event).hostname === 'localhost' &&
		['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(getRequestIP(event) ?? '')
	if (!localDevelopment) await requireProtectedMeshAccess(event)
	const levelId = Number(getRouterParam(event, 'levelId', { decode: true }))
	if (!Number.isSafeInteger(levelId) || levelId < 1) {
		throw createError({ status: 404, statusText: 'Level not found' })
	}
	const config = useRuntimeConfig()
	const data = await fetchGraphql(Zc_RecordLevelGeometryDocument, { levelId })
	const metadata = data.level?.levelMetadata.nodes[0]
	if (!metadata) throw createError({ status: 404, statusText: 'Level geometry not found' })
	const blocks = parseLevelGeometryBlocks(metadata.blocks)
	const digest = await protectedMeshCorpusDigest(
		config.blockMeshCorpusPath,
		config.blockMeshCorpusToken,
	)
	const key = protectedMeshBundleCacheKey(
		digest,
		blocks,
		metadata.environment,
		metadata.typeSkybox,
	)
	const bundle = await buildProtectedLevelMeshBundle(
		config.blockMeshCorpusPath,
		blocks,
		config.blockMeshCorpusToken,
		metadata.environment,
		metadata.typeSkybox,
	)
	for (const [name, value] of Object.entries({
		'cache-control': 'private, no-store',
		'content-disposition': `inline; filename="${key.slice(0, 20)}.zcmb"`,
		'content-type': 'application/vnd.zeepcentraal.mesh-bundle',
		'x-content-type-options': 'nosniff',
	})) {
		event.res.headers.set(name, value)
	}
	return bundle
})
