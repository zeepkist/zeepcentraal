import { useQuery, useSubscription } from '@urql/vue'
import { useWindowFocus } from '@vueuse/core'
import {
	Zc_SeasonLiveDocument,
	Zc_TrackTournamentOverallDocument,
} from '@zeepkist/graphql/generated'
import { type Ref, shallowRef } from 'vue'

import type { CursorPage } from '~/types/app'
import type { TrackTournamentType } from '~/types/tournament'
import { pinOverallViewer } from '~/utils/tournamentOverall'

export function useTrackTournamentOverall(
	type: TrackTournamentType,
	start: string,
	viewerId: Ref<number | undefined>,
) {
	const pagination = useCursorPagination(50, 'overall')
	const pageVisible = usePageVisibility()
	const focused = useWindowFocus()
	const variables = computed(() => ({
		start,
		type,
		viewerId: viewerId.value ?? 0,
		includeViewer: viewerId.value !== undefined,
		...pagination.variables.value,
	}))
	const result = useQuery({
		query: Zc_TrackTournamentOverallDocument,
		requestPolicy: 'cache-and-network',
		variables,
	})
	const live = useSubscription({
		query: Zc_SeasonLiveDocument,
		variables,
		pause: computed(() => import.meta.server || !pageVisible.value),
	})
	const period = shallowRef(result.data.value?.period)
	watch(variables, () => {
		period.value = undefined
	})
	watch(
		result.data,
		(data) => {
			period.value = data?.period
		},
		{ immediate: true },
	)
	watch(live.data, (data) => {
		if (data) period.value = data.period
	})

	const standings = computed(() =>
		pinOverallViewer(period.value?.standings?.nodes ?? [], period.value?.viewer?.nodes[0]),
	)
	const page = computed<CursorPage>(() => {
		const info = period.value?.standings?.pageInfo
		return {
			startCursor: String(info?.startCursor ?? '') || null,
			endCursor: String(info?.endCursor ?? '') || null,
			hasNextPage: info?.hasNextPage ?? false,
			hasPreviousPage: info?.hasPreviousPage ?? false,
		}
	})
	watch([focused, pageVisible], ([hasFocus, visible]) => {
		if (hasFocus && visible) result.executeQuery({ requestPolicy: 'network-only' })
	})
	async function prefetch() {
		if (import.meta.server) {
			await result
			period.value = result.data.value?.period
		}
	}
	return { standings, page, period, pagination, result, prefetch }
}
