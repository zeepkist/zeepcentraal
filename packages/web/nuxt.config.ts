import { fileURLToPath } from 'node:url'

import { ADVENTURE_SERIES } from './app/utils/adventureSeries.ts'
import { getBuildAssetsDir } from './config/buildAssets.ts'
import { clientFsStub } from './config/clientFsStub.ts'
import {
	filterDependencySourceWarnings,
	isUnusedNitroCookieWarning,
	nuxtComponentsOptimizerPlugin,
} from './config/devDiagnostics.ts'
import {
	createNitroCacheStorageOptions,
	NITRO_CACHE_MAX_ENTRY_SIZE,
	NITRO_CACHE_MAX_SIZE,
	OG_IMAGE_CACHE_TTL,
} from './config/nitroCache.ts'
import { NUXT_RUNTIME_INLINE } from './config/nuxtRuntime.ts'
import { uiIconClientBundle, uiIcons } from './config/uiIcons.ts'

const ogImageModuleUrl = import.meta.resolve('nuxt-og-image')
const ogImageUrlBuilderPath = fileURLToPath(
	new URL('./runtime/shared/urlEncoding.js', ogImageModuleUrl),
)

const productionGraphqlHttpUrl = 'https://graphql.zeepki.st'
const productionGraphqlWsUrl = 'wss://graphql.zeepki.st'
const siteUrl = 'https://zeepki.st'
const prerenderSitemap =
	process.env.NUXT_PRERENDER_SITEMAP === 'true' || process.env.NUXT_PRERENDER_FIXTURES === 'true'
const productionBackendUrl = 'https://backend.zeepki.st'

export default defineNuxtConfig({
	alias: {
		'#records-og-image-url-builder': ogImageUrlBuilderPath,
		// Bun's isolated peer variants must share Pinia's injection symbol and active store.
		pinia: fileURLToPath(import.meta.resolve('pinia')),
	},
	compatibilityDate: '2026-07-25',
	debug: process.env.NUXT_PROFILE === 'true' ? { perf: true } : process.env.NUXT_DEBUG === 'true',
	devtools: { enabled: process.env.NUXT_ENABLE_DEVTOOLS === 'true' },
	ssr: true,
	srcDir: 'app',
	future: {
		compatibilityVersion: 5,
		typescriptBundlerResolution: true,
	},
	experimental: {
		// AI Ready's i18n integration still imports runtime config through Nitro auto-imports.
		nitroAutoImports: true,
		early404: true,
		watcher: 'builder',
		emitRouteChunkError: 'automatic-immediate',
		crossOriginPrefetch: true,
		defaults: {
			nuxtLink: { prefetchOn: { interaction: true, visibility: false } },
		},
		writeEarlyHints: true,
		typedPages: true,
		buildCache: false,
		viewTransition: true,
		enforceModuleCompatibility: true,
	},
	appConfig: {
		ui: {
			colors: {
				primary: 'yellow',
				secondary: 'secondary',
				success: 'green',
				info: 'teal',
				warning: 'orange',
				error: 'red',
				neutral: 'warm-neutral',
			},
			icons: uiIcons,
		},
	},
	css: ['~/assets/css/tailwind.css'],
	components: [
		{
			path: '~/components',
			pathPrefix: false,
		},
	],
	modules: [
		'@nuxt/fonts',
		'@nuxt/ui',
		'@nuxtjs/i18n',
		'@nuxtjs/seo',
		'@nuxt/content',
		'@nuxt/image',
		'@pinia/nuxt',
		'nuxt-charts',
	],
	nuxtCharts: {
		global: false,
		include: ['LineChart', 'BarChart', 'DonutChart', 'FunnelChart'],
	},
	hooks: {
		'prepare:types': ({ tsConfig }) => {
			// Nuxt Content emits an untyped loader in .nuxt/content/components.ts.
			const paths = tsConfig.compilerOptions?.paths
			if (paths) paths['#content/components'] = ['../config/content-components.d.ts']
		},
		'nitro:init': (nitro) => {
			if (nitro.options.dev || !prerenderSitemap) return
			const graphqlUrl = process.env.NUXT_PUBLIC_GRAPHQL_HTTP_URL ?? productionGraphqlHttpUrl
			let inventory: Awaited<
				ReturnType<typeof import('./config/prerenderSitemap').buildSitemapInventory>
			>
			nitro.hooks.hook('prerender:routes', async (routes) => {
				const { buildSitemapInventory } = await import('./config/prerenderSitemap')
				inventory = await buildSitemapInventory(graphqlUrl, nitro.options.rootDir)
				for (const route of inventory.contentRoutes) routes.add(route)
				nitro.logger.info(`Sitemap inventory: ${inventory.shards.size} XML shards`)
				for (const [operation, { calls, totalMs, maxMs }] of inventory.timings) {
					nitro.logger.info(
						`${operation}: ${calls} calls, ${Math.round(totalMs / calls)} ms mean, ${Math.round(maxMs)} ms max`,
					)
				}
			})
			nitro.hooks.hook('prerender:config', (config) => {
				config.runtimeConfig = {
					...config.runtimeConfig,
					buildSitemapPaths: [...inventory.shards.keys()],
				}
			})
			nitro.hooks.hook('prerender:done', async () => {
				const { writeSitemapShards } = await import('./config/prerenderSitemap')
				await writeSitemapShards(nitro.options.output.publicDir, siteUrl, inventory.shards)
			})
		},
		ready: (nuxt) => {
			// Register after modules so their dependency entries are already present.
			nuxt.hook('vite:extendConfig', (config, { isClient }) => {
				if (!isClient || !config.optimizeDeps?.include) return
				// Bun isolates transitive dependencies beside their owning package.
				config.optimizeDeps.include = config.optimizeDeps.include.map((dependency) => {
					if (
						dependency === 'vccs' ||
						dependency === 'motion-v' ||
						dependency.startsWith('vccs > ')
					) {
						return `nuxt-charts > ${dependency}`
					}
					if (dependency.startsWith('@nuxtjs/mdc > ')) {
						return `@nuxt/content > ${dependency}`
					}
					return dependency
				})
			})
		},
	},
	content: {
		experimental: {
			sqliteConnector: 'native',
		},
		database: {
			type: 'sqlite',
			filename: ':memory:',
		},
		build: {
			markdown: {
				highlight: {
					theme: {
						default: 'github-dark',
						dark: 'github-dark',
						light: 'github-light',
					},
					langs: ['graphql', 'json', 'python'],
				},
			},
		},
	},
	typescript: {
		strict: true,
		typeCheck: false,
		tsConfig: {
			compilerOptions: {
				noUncheckedIndexedAccess: true,
			},
		},
	},
	runtimeConfig: {
		buildSitemapPaths: [] as string[],
		backendUrl: '',
		graphqlHttpUrl: '',
		blockMeshCorpusPath: process.env.NUXT_BLOCK_MESH_CORPUS_PATH ?? '',
		blockMeshCorpusToken: process.env.NUXT_BLOCK_MESH_CORPUS_TOKEN ?? '',
		githubToken: process.env.NUXT_GITHUB_TOKEN ?? '',
		modioApiKey: process.env.NUXT_MODIO_API_KEY ?? '',
		modioApiEndpoint: process.env.NUXT_MODIO_API_ENDPOINT ?? 'https://api.mod.io/',
		public: {
			graphqlHttpUrl: process.env.NUXT_PUBLIC_GRAPHQL_HTTP_URL ?? productionGraphqlHttpUrl,
			graphqlWsUrl: process.env.NUXT_PUBLIC_GRAPHQL_WS_URL ?? productionGraphqlWsUrl,
			backendUrl: process.env.NUXT_PUBLIC_BACKEND_URL ?? productionBackendUrl,
			ghostCdnOrigins: process.env.NUXT_PUBLIC_GHOST_CDN_ORIGINS ?? 'https://cdn.zeepki.st',
			turnstileSiteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY ?? 'replace-me',
		},
	},
	image: {
		provider: 'none',
	},
	icon: {
		clientBundle: uiIconClientBundle,
	},
	routeRules: {
		'/auth/callback': { redirect: { to: '/?auth=callback', statusCode: 302 } },
		'/records/me': { robots: false },
		'/settings': { robots: false },
		'/settings/**': { robots: false },
		'/record/**': { headers: { 'x-robots-tag': 'noindex' } },
	},
	vite: {
		resolve: { dedupe: ['vue', 'pinia'] },
		plugins: [
			clientFsStub(),
			{
				name: 'zeepcentraal-dependency-diagnostics',
				configResolved(config) {
					config.logger.warn = filterDependencySourceWarnings(
						config.logger.warn.bind(config.logger),
					)
					config.logger.warnOnce = filterDependencySourceWarnings(
						config.logger.warnOnce.bind(config.logger),
					)
				},
			},
		],
		optimizeDeps: {
			include: ['@nuxt/content > slugify', '@unhead/schema-org/vue', '@urql/vue'],
			rolldownOptions: { plugins: [nuxtComponentsOptimizerPlugin()] },
		},
	},
	nitro: {
		hooks: {
			'rollup:before': (_nitro, config) => {
				const onwarn = config.onwarn
				config.onwarn = (warning, warn) => {
					if (isUnusedNitroCookieWarning(warning)) return
					if (onwarn) onwarn(warning, warn)
					else warn(warning)
				}
			},
		},
		preset: 'bun',
		externals: { inline: [NUXT_RUNTIME_INLINE] },
		compressPublicAssets: true,
		storage: {
			cache: createNitroCacheStorageOptions(),
		},
		esbuild: {
			options: {
				target: 'esnext',
			},
		},
	},
	colorMode: {
		preference: 'dark',
		fallback: 'dark',
		classSuffix: '',
		storage: 'cookie',
		storageKey: 'colour_mode',
	},
	fonts: {
		families: [
			{
				name: 'DINish',
				src: '/fonts/DINish.woff2',
				style: 'normal',
				weight: '300 900',
				global: true,
			},
		],
		providers: {
			adobe: false,
			bunny: false,
			fontshare: false,
			fontsource: false,
			google: false,
			googleicons: false,
			npm: false,
		},
	},
	i18n: {
		baseUrl: 'https://zeepki.st',
		defaultLocale: 'en',
		strategy: 'no_prefix',
		langDir: '../i18n/locales',
		locales: [
			{
				code: 'en',
				language: 'en-GB',
				name: 'English',
				files: ['en.ts'],
				isCatchallLocale: true,
			},
			/*
			{
				code: 'de',
				language: 'de-DE',
				name: 'Deutsch',
				files: ['en.ts', 'de.json'],
			},
			*/
			//{ code: 'ja', language: 'ja-JP', name: '日本語', files: ['en.ts'] },
			//{ code: 'nl', language: 'nl-NL', name: 'Nederlands', files: ['en.ts'] },
			//{ code: 'no', language: 'no-NO', name: 'Norsk', files: ['en.ts'] },
		],
		detectBrowserLanguage: {
			useCookie: true,
			cookieKey: 'i18n_redirected',
			redirectOn: 'root',
			alwaysRedirect: false,
		},
	},
	site: {
		url: siteUrl,
		name: 'ZeepCentraal',
	},
	seo: {
		enabled: true,
	},
	aiReady: {
		enabled: false,
	},
	skewProtection: false,
	schemaOrg: {
		enabled: true,
		identity: {
			type: 'Organization',
			name: 'ZeepCentraal',
			url: siteUrl,
		},
	},
	ogImage: {
		enabled: true,
		runtimeCacheStorage: createNitroCacheStorageOptions({
			maxSize: NITRO_CACHE_MAX_SIZE,
			maxEntrySize: NITRO_CACHE_MAX_ENTRY_SIZE,
			ttl: OG_IMAGE_CACHE_TTL,
		}),
		defaults: {
			cacheMaxAgeSeconds: 86_400,
			width: 1200,
			height: 630,
		},
		security: {
			restrictRuntimeImagesToOrigin: true,
		},
	},
	linkChecker: {
		enabled: false,
	},
	robots: {
		enabled: true,
		disallow: ['/records/me', '/settings'],
	},
	sitemap: {
		enabled: prerenderSitemap,
		zeroRuntime: prerenderSitemap,
		excludeAppSources: ['nuxt:prerender'],
		exclude: [
			'/adventure',
			'/cosmetic/**',
			'/cosmetics',
			'/record/**',
			'/records/me',
			'/settings',
			'/settings/**',
		],
		defaults: {
			changefreq: 'monthly',
			priority: 0.5,
		},
		sitemaps: {
			pages: {
				includeAppSources: true,
				exclude: ['/wiki', '/wiki/**'],
				urls: ADVENTURE_SERIES.map((series) => `/adventure/${series.slug}`),
			},
		},
	},
	app: {
		buildAssetsDir: getBuildAssetsDir(process.env.NUXT_BUILD_REVISION),
		head: {
			title: 'ZeepCentraal',
			htmlAttrs: { lang: 'en' },
			link: [
				{
					rel: 'preload',
					href: '/fonts/DINish.woff2',
					as: 'font',
					type: 'font/woff2',
					crossorigin: 'anonymous',
				},
				//{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
				{ rel: 'icon', type: 'image/png', href: '/favicon-32x32.png' },
				{ rel: 'icon', type: 'image/png', href: '/favicon-16x16.png' },
				{ rel: 'mask-icon', href: '/safari-pinned-tab.svg', color: '#5bbad5' },
				{ rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
				{ rel: 'manifest', href: '/site.webmanifest' },
				{ rel: 'shortcut icon', href: '/favicon.ico' },
			],
		},
	},
})
