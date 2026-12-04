<template>
	<PageContainer class="space-y-6 py-2">
		<header class="space-y-3">
			<p class="text-3xl font-bold md:text-4xl">{{ t('adventure.title') }}</p>
			<AdventureSeriesTabs
				:series="ADVENTURE_SERIES"
				:active-slug="seriesSlug"
				:label="t('adventure.tabsLabel')"
				:global-label="t('adventure.leaderboard.global')"
			/>
		</header>
		<UAlert
			v-if="adventure.countsQuery.error.value"
			color="error"
			variant="soft"
			:title="t('common.error')"
			:description="t('adventure.countsError')"
		/>
		<NuxtPage />
	</PageContainer>
</template>

<script setup lang="ts">
import { ADVENTURE_SERIES } from '~/utils/adventureSeries'

usePageSeo('adventure')

const route = useRoute()
const { t } = useAppI18n()
const session = useSessionStore()
const seriesSlug = computed(() =>
	'series' in route.params && typeof route.params.series === 'string'
		? route.params.series
		: undefined,
)
const adventure = useAdventure(seriesSlug, computed(() => session.user?.id))
provideAdventureContext(adventure)

await adventure.prefetch()
</script>
