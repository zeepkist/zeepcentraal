import { fileURLToPath } from 'node:url'
import { ADVENTURE_SERIES } from './app/utils/adventureSeries.ts'
import { getBuildAssetsDir } from './config/buildAssets.ts'
import { clientFsStub } from './config/clientFsStub.ts'
import {
	filterDependencySourceWarnings,
	isUnusedNitroCookieWarning,
	nuxtComponentsOptimizerPlugin,
} from './config/devDiagnostics.ts'
import { createNitroCacheStorageOptions } from './config/nitroCache.ts'
import { NUXT_RUNTIME_INLINE } from './config/nuxtRuntime.ts'
import { uiIconClientBundle, uiIcons } from './config/uiIcons.ts'

const ogImageModuleUrl = import.meta.resolve('nuxt-og-image')
const ogImageUrlBuilderPath = fileURLToPath(
	new URL('./runtime/shared/urlEncoding.js', ogImageModuleUrl),
)

const productionGraphqlHttpUrl = 'https://graphql.zeepki.st'
const productionGraphqlWsUrl = 'wss://graphql.zeepki.st'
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
		include: ['LineChart', 'BarChart', 'DonutChart'],
	},
	hooks: {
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
		typeCheck: process.env.NUXT_ENABLE_TYPECHECK === 'true',
		tsConfig: {
			compilerOptions: {
				noUncheckedIndexedAccess: true,
			},
		},
	},
	runtimeConfig: {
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
		'/adventure': { sitemap: false },
		'/cosmetic/**': { sitemap: false },
		'/cosmetics': { sitemap: false },
		'/records/me': { robots: false, sitemap: false },
		'/settings': { robots: false, sitemap: false },
		'/settings/**': { robots: false, sitemap: false },
		'/sitemaps/**': { swr: 600 },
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
		url: 'https://zeepki.st',
		name: 'ZeepCentraal',
	},
	seo: {
		enabled: true,
	},
	aiReady: {
		enabled: true,
	},
	skewProtection: false,
	schemaOrg: {
		enabled: true,
		identity: {
			type: 'Organization',
			name: 'ZeepCentraal',
			url: 'https://zeepki.st',
		},
	},
	ogImage: {
		enabled: true,
		defaults: {
			width: 1200,
			height: 630,
		},
		security: {
			//restrictRuntimeImagesToOrigin: true,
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
		defaults: {
			changefreq: 'daily',
			priority: 0.7,
		},
		sitemaps: {
			pages: {
				includeAppSources: true,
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
				{ rel: 'preconnect', href: 'https://challenges.cloudflare.com' },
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
			script: [
				{
					src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
					async: true,
					defer: true,
				},
			],
		},
	},
})
