import { useQuery } from '@urql/vue'
import { type Zc_UserLevelCardFragment, Zc_UserLevelsDocument } from '@zeepkist/graphql/generated'
import type { MaybeRefOrGetter } from 'vue'

import type { UserProfileSummaryModel } from '~/composables/useUserProfileSummary'
import type { LevelSummary } from '~/types/app'
import { getLevelHotWindows } from '~/utils/levelExplorer'
import { mapLevelSummary } from '~/utils/levelSummary'

export function mapUserLevel(
	level: Zc_UserLevelCardFragment,
	recordCount = level.records.totalCount,
): LevelSummary {
	return mapLevelSummary(level, recordCount)
}

export function useUserLevels(
	steamId: Ref<string>,
	summaryData: UserProfileSummaryModel,
	active: MaybeRefOrGetter<boolean>,
	viewerId: Ref<number | undefined>,
) {
	const levelsPrefetch = useViewportPrefetch()
	const levelWindows = useState(`user-level-windows:${steamId.value}`, () => getLevelHotWindows())
	const userId = computed(() => summaryData.user.value?.id)
	const levelsQuery = useQuery({
		query: Zc_UserLevelsDocument,
		variables: computed(() => ({
			userId: userId.value ?? 0,
			steamId: steamId.value,
			since: levelWindows.value.yearSince,
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
		pause: computed(
			() =>
				import.meta.server ||
				userId.value === undefined ||
				!toValue(active) ||
				!levelsPrefetch.active.value,
		),
	})
	const recentLevels = computed<LevelSummary[]>(() =>
		(levelsQuery.data.value?.recentUser?.levelItems.nodes ?? []).flatMap(({ level }) =>
			level ? [mapUserLevel(level)] : [],
		),
	)
	const popularLevels = computed<LevelSummary[]>(() =>
		(levelsQuery.data.value?.popularLevels?.nodes ?? []).map((level) =>
			mapUserLevel(level, level.periodRecords.totalCount),
		),
	)

	return {
		levelsActive: levelsPrefetch.active,
		levelsQuery,
		levelsTarget: levelsPrefetch.target,
		popularLevels,
		recentLevels,
	}
}
