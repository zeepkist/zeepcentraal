import { defineNitroPlugin } from 'nitropack/runtime'
import { useRuntimeConfig } from 'nuxt/server'

export default defineNitroPlugin((nitroApp) => {
	if (!import.meta.prerender) return
	nitroApp.hooks.hook('sitemap:index-resolved', ({ event, sitemaps }) => {
		for (const path of useRuntimeConfig(event).buildSitemapPaths) {
			sitemaps.push({ sitemap: new URL(path, getSiteConfig(event).url).href })
		}
	})
})
