<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'

const props = defineProps<{ type: TrackTournamentType; title: string }>()
const { t } = useAppI18n()
const { history, page, pagination, prefetch, result } = useTrackTournamentIndex(props.type)
useSeoMeta({
	title: () => `${t('tournaments.history')} · ${props.title}`,
	description: () => t('tournaments.historyDescription'),
})
await prefetch()
</script>

<template>
	<ShowcasePage>
		<TournamentFormatNavigation :type="type" :title="title" view="archive" />
		<section class="space-y-6">
			<h1 class="text-4xl font-black tracking-tight text-highlighted">
				{{ t('tournaments.history') }}
			</h1>
			<DataState
				v-slot="{ pending }"
				render-pending
				:pending="pagination.isInitialPending(result.fetching.value, history.length)"
				:error="result.error.value?.message"
				:empty="history.length === 0"
				:loading-label="t('common.loading')"
				:error-title="t('common.error')"
				:empty-title="t('tournaments.noHistory')"
			>
				<TournamentCardGrid
					:pending="pending"
					:events="history"
					:transition-scope="`tournament-history-${type}`"
				/>
			</DataState>
			<ExplorerPagination
				:page="page"
				:pagination="pagination"
				:pending="result.fetching.value"
			/>
		</section>
	</ShowcasePage>
</template>
