<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'

const props = defineProps<{ type: TrackTournamentType; title: string }>()
const { t } = useAppI18n()
const pageTitle = computed(() => t('tournaments.overall.pageTitle', { title: props.title }))

useSeoMeta({
	title: () => pageTitle.value,
	description: () => t('tournaments.overall.pageTitle', { title: props.title }),
	robots: 'index, follow',
})
// Nuxt SEO supplies route-specific canonical URLs, excluding pagination queries.
</script>

<template>
	<PageContainer class="space-y-6 py-2">
		<TournamentFormatNavigation :type="type" :title="title" view="overall" />
		<TournamentOverallLeaderboard :type="type" />
	</PageContainer>
</template>
