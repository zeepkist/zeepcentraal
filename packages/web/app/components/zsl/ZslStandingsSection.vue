<template>
	<section>
		<SectionHeader :title="t('zsl.standings')" />
		<DataState
			v-slot="{ pending }"
			render-pending
			:pending="pagination.isInitialPending(fetching, standings.length)"
			:error="error"
			:empty="standings.length === 0"
			:loading-label="t('common.loading')"
			:error-title="t('common.error')"
			:empty-title="t('common.empty')"
		>
			<ZslStandingsTable
				:supporters="supporters"
				:pending="pending"
				:standings="standings"
				:viewer-user-id="viewerUserId"
				:round-labels="roundLabels"
				:show-time="showTime"
				:fastest-time="fastestTime"
				:show-levels-played="showLevelsPlayed"
				:labels="tableLabels"
			/>
		</DataState>
		<ExplorerPagination
			class="mt-4"
			:page="page"
			:pagination="pagination"
			:pending="fetching"
		/>
	</section>
</template>
<script setup lang="ts">
import type { CursorPage, ZslStanding } from '~/types/app'
import type { SupporterMap } from '~/utils/supporters'
defineProps<{
	pagination: ReturnType<typeof useCursorPagination>
	page: CursorPage
	standings: ZslStanding[]
	fetching: boolean
	error?: string
	supporters: SupporterMap
	viewerUserId?: number
	roundLabels?: string[]
	showTime?: boolean
	fastestTime?: number
	showLevelsPlayed?: boolean
}>()
const { t } = useAppI18n()
const tableLabels = computed(() => ({
	position: t('common.rank'),
	player: t('common.user'),
	time: t('common.time'),
	delta: t('common.delta'),
	points: t('common.points'),
	levelsPlayed: t('zsl.levelsPlayed'),
	openPlayer: t('auth.profile'),
	unknown: t('zsl.unknown'),
	yourStanding: t('zsl.yourStanding'),
	emptyValue: t('common.unavailable'),
}))
</script>
