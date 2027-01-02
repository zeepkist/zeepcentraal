<template>
	<ShowcasePage>
		<SectionPageHeader :title="t('adventure.title')">
			<AdventureSeriesTabs
				:series="ADVENTURE_SERIES"
				:active-slug="seriesSlug"
				:label="t('adventure.tabsLabel')"
				:global-label="t('adventure.leaderboard.global')"
			/>
		</SectionPageHeader>
		<UAlert
			v-if="adventure.countsQuery.error.value"
			color="error"
			variant="soft"
			:title="t('common.error')"
			:description="t('adventure.countsError')"
		/>
		<NuxtPage />
	</ShowcasePage>
</template>

<script setup lang="ts">
import { ADVENTURE_SERIES } from '~/utils/adventureSeries'

// Native transitions can scroll the focused series tab to the top of the viewport.
onBeforeRouteUpdate((to) => {
	to.meta.viewTransition = false
})
usePageSeo('adventure')

const route = useRoute()
const { t } = useAppI18n()
const session = useSessionStore()
const seriesSlug = computed(() =>
	'series' in route.params && typeof route.params.series === 'string'
		? route.params.series
		: undefined,
)
const adventure = useAdventure(
	seriesSlug,
	computed(() => session.user?.id),
)
provideAdventureContext(adventure)

await adventure.prefetch()
</script>
