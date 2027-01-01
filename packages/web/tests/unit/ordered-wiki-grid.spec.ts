import { afterEach, expect, test, vi } from 'vitest'
import { computed, createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

import ContentWikiOrderedGrid from '../../app/components/content/ContentWikiOrderedGrid.vue'
import { useOrderedWikiPages } from '../../app/composables/useOrderedWikiPages'
import type { WikiPageMetadata } from '../../app/utils/orderedWikiPages'

const folder = 'wiki/guides'
const page = (name: string, extra: Partial<WikiPageMetadata> = {}): WikiPageMetadata => ({
	stem: `${folder}/${name}`,
	path: `/${folder}/${name}`,
	title: `Title ${name}`,
	description: `Description ${name}`,
	navIcon: 'activity',
	...extra,
})

afterEach(() => vi.unstubAllGlobals())

test('renders configured cards for direct pages and subfolder indexes', async () => {
	const documents = [
		page('last', { navOrder: 2 }),
		page('unordered'),
		page('no-icon', { navOrder: 3, navIcon: undefined }),
		page('first', { navOrder: 1 }),
		page('nested/index', { path: `/${folder}/nested`, navOrder: 1.5 }),
		page('other/index', { path: `/${folder}/other` }),
		page('nested/child', { navOrder: 1 }),
	]
	const query = {
		select: () => query,
		where: () => query,
		all: async () => documents,
	}
	vi.stubGlobal('computed', computed)
	vi.stubGlobal('useRoute', () => ({ path: `/${folder}` }))
	vi.stubGlobal('queryCollection', () => query)
	vi.stubGlobal('useOrderedWikiPages', useOrderedWikiPages)
	vi.stubGlobal('useAsyncData', async (_key: unknown, handler: () => Promise<unknown>) => ({
		data: ref(await handler()),
		error: ref(null),
	}))
	const app = createSSRApp(ContentWikiOrderedGrid)
	app.component(
		'ContentResourceGrid',
		defineComponent({
			setup(_, { slots }) {
				return () => h('div', slots.default?.())
			},
		}),
	)
	app.component(
		'ContentResourceCard',
		defineComponent({
			props: ['to', 'title', 'description', 'icon'],
			setup(props) {
				return () => h('a', { href: props.to, 'data-icon': props.icon }, props.title)
			},
		}),
	)

	expect(await renderToString(app)).toContain(
		'<a href="/wiki/guides/first" data-icon="activity">Title first</a><a href="/wiki/guides/nested" data-icon="activity">Title nested/index</a><a href="/wiki/guides/last" data-icon="activity">Title last</a>',
	)
})
