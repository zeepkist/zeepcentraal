<template>
	<section
		id="adventure-series-panel"
		role="tabpanel"
		:aria-labelledby="`adventure-series-${series.slug}`"
	>
		<AdventureLeaderboard :key="series.slug" :series="series.slug" />
	</section>
</template>

<script setup lang="ts">
import { findAdventureSeries } from '~/utils/adventureSeries'

const route = useRoute('adventure-series')
const { t } = useAppI18n()
const initialSeries = findAdventureSeries(route.params.series)

if (!initialSeries) {
	throw createError({ statusCode: 404, statusMessage: t('adventure.notFound') })
}

const series = computed(() => findAdventureSeries(route.params.series) ?? initialSeries)
defineOgImage(
	'AdventureSeries.takumi',
	{ slug: computed(() => series.value.slug) },
	{ cacheMaxAgeSeconds: 604_800 },
)
watch(
	() => route.params.series,
	(value) => {
		if (!findAdventureSeries(value)) {
			showError(createError({ statusCode: 404, statusMessage: t('adventure.notFound') }))
		}
	},
)
</script>
