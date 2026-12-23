<template>
	<ContentPage
		v-if="document"
		:breadcrumbs="breadcrumbs"
		:breadcrumb-label="t('common.breadcrumbs')"
		:document="document"
		:table-of-contents-title="t('common.tableOfContents')"
		show-table-of-contents
	/>
</template>

<script setup lang="ts">
import { modkistReleasesKey } from '~/composables/useModkistReleasesContext'
import type { ModkistReleases } from '~/types/modkist'

const route = useRoute('wiki-slug')
const { t } = useAppI18n()
const slugSegments = computed(() => {
	const slug = route.params.slug
	return Array.isArray(slug) ? slug : [String(slug)]
})
const breadcrumbs = computed(() =>
	buildAncestorBreadcrumbs('/wiki', t('pages.wiki.breadcrumb'), slugSegments.value),
)
const path = computed(() => `/wiki/${slugSegments.value.join('/')}`)
const documentRequest = useAsyncData(
	() => `wiki-${path.value}`,
	() => queryCollection('wiki').path(path.value).first(),
)
const { data: document } = documentRequest

const isSetupPage = computed(() => path.value === '/wiki/setup-modkist')
const releaseQuery = useFetch<ModkistReleases>('/api/modkist/releases', {
	key: 'modkist-releases',
	immediate: import.meta.server && isSetupPage.value && !import.meta.prerender,
	server: isSetupPage.value && !import.meta.prerender,
})
const releases = computed(() => releaseQuery.data.value ?? null)
provide(modkistReleasesKey, releases)
if (import.meta.client) {
	function loadReleases() {
		if (
			isSetupPage.value &&
			!releaseQuery.data.value &&
			releaseQuery.status.value !== 'pending'
		) {
			void releaseQuery.execute()
		}
	}
	watch(isSetupPage, loadReleases)
	onMounted(loadReleases)
}
useSeoMeta({ title: () => document.value?.title, description: () => document.value?.description })
defineOgImage('WikiContent.takumi', { slug: path })

await Promise.all([documentRequest, releaseQuery])
if (!document.value) {
	throw createError({ statusCode: 404, statusMessage: t('pages.wiki.notFound') })
}
</script>
