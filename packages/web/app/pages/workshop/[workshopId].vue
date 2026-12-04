<script setup lang="ts">
const route = useRoute()
const { t, locale } = useAppI18n()
const session = useSessionStore()
const workshopId = computed(() => String(route.params.workshopId))
const { detail, workshop, result, levels, page, pagination, validId, prefetch } = useWorkshopDetail(workshopId, computed(() => session.user?.id))
if (import.meta.server) await prefetch()
const levelCount = computed(() => result.data.value?.levels?.totalCount)
const levelCountLabel = computed(() => {
	const count = levelCount.value
	return count == null ? undefined : t(count === 1 ? 'common.oneLevel' : 'levels.results', { count: new Intl.NumberFormat(locale.value).format(count) })
})
const title = computed(() => workshop.value?.name ?? t('pages.workshop.seo.title'))
const description = computed(() => workshop.value ? t('workshop.detail.seoDescription', { name: workshop.value.name }) : t('pages.workshop.seo.description'))
useSeoMeta({
	title,
	ogTitle: title,
	twitterTitle: title,
	description,
	ogDescription: description,
	twitterDescription: description,
	ogImage: () => workshop.value?.imageUrl ?? undefined,
	twitterImage: () => workshop.value?.imageUrl ?? undefined,
	twitterCard: 'summary_large_image',
})
useDiscordComponentEmbed(() => workshop.value ? {
	title: workshop.value.name,
	description: workshop.value.authorName ? `By ${workshop.value.authorName}` : undefined,
	image: workshop.value.imageUrl,
	rows: result.error.value ? undefined : levels.value.slice(0, 3).map((level) => ({ name: level.name, url: `/level/${level.xxHash}` })),
	links: [{ label: 'Steam Workshop', url: `https://steamcommunity.com/sharedfiles/filedetails/?id=${workshop.value.workshopId}` }],
} : undefined)
const levelLabels = computed(() => ({
	adventureLabel: t('common.adventure'),
	pointsLabel: t('common.levelPoints'),
	recordsLabel: t('common.records'),
	personalBestsLabel: t('levels.card.personalBests'),
	ratingLabel: t('levels.card.rating'),
	unavailableLabel: t('levels.card.unavailable'),
	worldRecordLabel: t('levels.card.worldRecord'),
	authorTimeLabel: t('levels.card.authorTime'),
	byLabel: t('levels.card.by'),
	createdLabel: t('levels.card.created'),
}))
</script>

<template>
	<PageContainer class="py-2">
		<DataState :pending="validId && detail.fetching.value" :error="validId ? detail.error.value?.message : null" :empty="!workshop" :loading-label="t('common.loading')" :error-title="t('common.error')" :empty-title="t('workshop.detail.notFound')">
			<div v-if="workshop" class="space-y-6">
				<WorkshopDetailHero :workshop="workshop" />
				<section aria-labelledby="workshop-levels-heading" class="space-y-4">
					<div class="flex items-center justify-between gap-2">
						<h2 id="workshop-levels-heading" class="text-2xl font-bold">{{ t('workshop.detail.levelsTitle') }}</h2>
						<p v-if="levelCountLabel" class="ml-auto text-right text-sm text-muted-foreground">{{ levelCountLabel }}</p>
					</div>
					<DataState :pending="pagination.isInitialPending(result.fetching.value, levels.length)" :error="result.error.value?.message" :empty="levels.length === 0" :loading-label="t('common.loading')" :error-title="t('common.error')" :empty-title="t('common.empty')">
						<LevelGrid showcase :columns="4" :levels="levels" :transition-scope="`workshop-levels-${workshopId}`" v-bind="levelLabels" />
					</DataState>
					<WorkshopPagination :page="page" :pagination="pagination" :pending="result.fetching.value" />
				</section>
			</div>
		</DataState>
	</PageContainer>
</template>
