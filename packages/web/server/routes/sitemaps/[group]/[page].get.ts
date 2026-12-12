import { createError, defineEventHandler, getRouterParam } from 'nuxt/server'

export default defineEventHandler((event) => {
	if (getRouterParam(event, 'group') === 'records') {
		throw createError({ statusCode: 410, statusMessage: 'Record sitemaps removed' })
	}
	throw createError({ statusCode: 404, statusMessage: 'Sitemap page not found' })
})
