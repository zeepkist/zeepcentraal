<script setup lang="ts">
import { useClientHandle } from '@urql/vue'
import { Zc_TournamentSeasonsDocument } from '@zeepkist/graphql/generated'

import type { TrackTournamentType } from '~/types/tournament'
import { tournamentPath } from '~/utils/tournament'
import { tournamentSeasons } from '~/utils/tournamentSeason'

const props = defineProps<{ type: TrackTournamentType; title: string }>()
const { t } = useAppI18n()
const pageTitle = computed(() => t('tournaments.overall.pageTitle', { title: props.title }))

useSeoMeta({
	title: () => pageTitle.value,
	description: () => t('tournaments.overall.pageTitle', { title: props.title }),
	robots: 'index, follow',
})
// Nuxt SEO supplies route-specific canonical URLs, excluding pagination queries.

const route = useRoute()
const { client } = useClientHandle()
const { data, error } = await useAsyncData(
	`tournament-seasons:${props.type}:${route.path}`,
	async () => {
		const now = new Date().toISOString()
		const response = await client
			.query(
				Zc_TournamentSeasonsDocument,
				{ type: props.type, now },
				{ requestPolicy: 'network-only' },
			)
			.toPromise()
		if (response.error || !response.data)
			throw createError({ statusCode: 503, statusMessage: 'Tournament seasons unavailable' })
		return { now, ...response.data }
	},
)
if (error.value || !data.value)
	throw createError({ statusCode: 503, statusMessage: 'Tournament seasons unavailable' })
const { now } = data.value
const seasons = tournamentSeasons(props.type, now, data.value)
const slug = 'season' in route.params ? route.params.season : undefined
const season = seasons.find((item) => item.slug === slug)
if (!slug) {
	await navigateTo(
		{ path: tournamentPath(props.type, 'overall/' + seasons[0].slug), query: route.query },
		{ replace: true },
	)
} else if (!season) {
	throw createError({ statusCode: 404, statusMessage: 'Season not found' })
}
</script>

<template>
	<ShowcasePage>
		<TournamentFormatNavigation :type="type" :title="title" view="overall" />
		<TournamentOverallLeaderboard
			v-if="season"
			:type="type"
			:season="season"
			:seasons="seasons"
			:now="now"
		/>
	</ShowcasePage>
</template>
