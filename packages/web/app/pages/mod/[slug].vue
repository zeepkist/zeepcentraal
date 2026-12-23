<template>
	<ShowcasePage>
		<ModDetailHero v-if="data?.mod" :mod="data.mod" :by-label="byLabel" :labels="heroLabels" />
		<DataState
			v-else
			:pending="pending"
			:error="error"
			:empty="!pending && !data?.mod"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('mods.detail.notFound')"
		>
			<template #pending>
				<SharedDetailPreview
					v-if="transitionPreview"
					entity="mod"
					:entity-id="slug"
					:preview="transitionPreview"
				/>
				<ShowcaseHeaderSkeleton v-else context description :facts="6" :actions="1" />
			</template>
		</DataState>
		<DetailColumns v-if="data?.mod" content-first explorer>
			<ModDescription
				:title="t('mods.detail.description')"
				:empty-label="t('mods.detail.descriptionEmpty')"
				:description-html="data.mod.descriptionHtml"
			/>
			<template #sidebar>
				<section>
					<SectionHeader
						:title="t('mods.detail.dependencies')"
						:description="t('mods.detail.dependenciesDescription')"
					/>
					<ModGrid
						v-if="data.dependencies.length"
						:mods="data.dependencies"
						:labels="cardLabels"
						:transition-scope="`mod-dependencies-${slug}`"
						single-column
					/>
					<SidebarPanel v-else class="text-sm text-muted-foreground">
						{{ t('mods.detail.noDependencies') }}
					</SidebarPanel>
				</section>
				<ModkistPromoCard />
			</template>
		</DetailColumns>
	</ShowcasePage>
</template>

<script setup lang="ts">
import type { ModDetailResponse } from '~/types/mod'
import { normalizeModSlug } from '~/utils/modExplorer'

definePageMeta({ alias: '/mods/:slug' })

const route = useRoute('mod-slug')
const { t } = useAppI18n()
const slug = normalizeModSlug(route.params.slug)
if (!slug) throw createError({ statusCode: 404, statusMessage: t('mods.detail.notFound') })

const request = useFetch<ModDetailResponse>(`/api/modio/mods/${slug}`, {
	$fetch: import.meta.server ? globalThis.$fetch : undefined,
	query: { dependencies: 'true' },
	key: `mod-detail:${slug}`,
})

const data = request.data
const pending = computed(() => request.status.value === 'pending')
const error = computed(() => request.error.value?.message ?? null)
const transition = useSharedViewTransition()
const transitionPreview = computed(() => transition.preview('mod', slug))

const byLabel = computed(() => t('mods.detail.by', { author: data.value?.mod.authorName ?? '' }))
const heroLabels = computed(() => ({
	version: t('mods.card.version'),
	size: t('mods.card.size'),
	downloads: t('mods.card.downloads'),
	subscribers: t('mods.detail.subscribers'),
	published: t('mods.detail.published'),
	updated: t('mods.detail.updated'),
	openModio: t('mods.detail.openModio'),
	unavailable: t('mods.card.unavailable'),
}))
const cardLabels = computed(() => ({
	versionLabel: t('mods.card.version'),
	sizeLabel: t('mods.card.size'),
	downloadsLabel: t('mods.card.downloads'),
	ratingLabel: t('mods.card.rating'),
	updatedLabel: t('mods.card.updated'),
	openModioLabel: t('mods.card.openModio'),
	unavailableLabel: t('mods.card.unavailable'),
}))

const title = computed(() => data.value?.mod.name ?? t('pages.mods.seo.title'))
const description = computed(() =>
	data.value?.mod
		? t('mods.detail.seoDescription', { name: data.value.mod.name })
		: t('pages.mods.seo.description'),
)
useSeoMeta({
	title: () => title.value,
	description,
	ogTitle: title,
	ogDescription: description,
	twitterCard: 'summary_large_image',
})
useSchemaOrg([defineWebPage({ name: title, description })])
defineOgImage('ModDetail.takumi', { slug })
useDiscordComponentEmbed(() =>
	data.value
		? {
				title: data.value.mod.name,
				description: data.value.mod.summary,
				image: data.value.mod.imageUrl,
				links: [
					{ label: 'View on mod.io', url: data.value.mod.profileUrl },
					{ label: 'Browse mods', url: '/mods' },
				],
			}
		: undefined,
)

if (import.meta.server) await request
if (request.error.value?.statusCode === 404) {
	throw createError({ statusCode: 404, statusMessage: t('mods.detail.notFound') })
}
</script>
