import urql, {
	cacheExchange,
	createClient,
	fetchExchange,
	ssrExchange,
	subscriptionExchange,
} from '@urql/vue'
import type { Client as GraphqlWsClient, SubscribePayload } from 'graphql-ws'

export default defineNuxtPlugin((nuxtApp) => {
	const config = useRuntimeConfig()
	const ssr = ssrExchange({ isClient: true, initialState: nuxtApp.payload.data.urql })
	let wsClientPromise: Promise<GraphqlWsClient> | undefined
	const websocketStatus = useState<'idle' | 'connecting' | 'connected' | 'disconnected'>(
		'graphql-ws-status',
		() => 'idle',
	)
	const getWsClient = () => {
		wsClientPromise ??= import('graphql-ws').then(({ createClient: createWsClient }) =>
			createWsClient({
				url: config.public.graphqlWsUrl,
				on: {
					connecting: () => {
						websocketStatus.value = 'connecting'
					},
					connected: () => {
						websocketStatus.value = 'connected'
					},
					closed: () => {
						websocketStatus.value = 'disconnected'
					},
					error: () => {
						websocketStatus.value = 'disconnected'
					},
				},
			}),
		)
		return wsClientPromise
	}
	const client = createClient({
		url: config.public.graphqlHttpUrl,
		preferGetMethod: false,
		// Development can query the public GraphQL endpoint across origins without cookies.
		fetchOptions: { credentials: import.meta.dev ? 'same-origin' : 'include' },
		exchanges: [
			cacheExchange,
			ssr,
			subscriptionExchange({
				forwardSubscription(request) {
					return {
						subscribe(sink) {
							let cancelled = false
							let unsubscribe: (() => void) | undefined
							void getWsClient()
								.then((wsClient) => {
									if (cancelled) return
									unsubscribe = wsClient.subscribe(
										request as SubscribePayload,
										sink,
									)
									if (cancelled) unsubscribe()
								})
								.catch((error: unknown) => {
									if (!cancelled) sink.error?.(error)
								})
							return {
								unsubscribe() {
									cancelled = true
									unsubscribe?.()
								},
							}
						},
					}
				},
			}),
			fetchExchange,
		],
	})
	nuxtApp.vueApp.use(urql, client)
	const prefetching = new Set<string>()
	nuxtApp.hook('link:prefetch', async (path) => {
		if (
			!path.startsWith('/') ||
			path.startsWith('//') ||
			prefetching.has(path) ||
			prefetching.size >= 2
		)
			return
		const route = nuxtApp.$router.resolve(path)
		if (route.path === nuxtApp.$router.currentRoute.value.path) return
		prefetching.add(path)
		try {
			const { prefetchRouteData } = await import('~/utils/prefetchRouteData')
			await nuxtApp.runWithContext(() =>
				prefetchRouteData(client, route, useSessionStore().user?.id),
			)
		} finally {
			prefetching.delete(path)
		}
	})
})
