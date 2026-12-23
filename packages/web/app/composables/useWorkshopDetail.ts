import { useQuery } from '@urql/vue'
import { Zc_WorkshopDetailDocument, Zc_WorkshopLevelsDocument } from '@zeepkist/graphql/generated'
import type { Ref } from 'vue'

import { mapLevelSummary } from '~/utils/levelSummary'
import { isWorkshopId, mapWorkshopPage, mapWorkshopSummary } from '~/utils/workshop'

export function useWorkshopDetail(workshopId: Ref<string>, viewerId: Ref<number | undefined>) {
	const validId = computed(() => isWorkshopId(workshopId.value))
	const pagination = useCursorPagination(24, 'levels')
	const detail = useQuery({
		query: Zc_WorkshopDetailDocument,
		variables: computed(() => ({ workshopId: validId.value ? workshopId.value : '0' })),
		pause: computed(() => !validId.value),
	})
	const workshop = computed(() => {
		const value = detail.data.value?.workshopItem
		return validId.value && value && String(value.workshopId) === workshopId.value
			? mapWorkshopSummary(value)
			: null
	})
	const result = useQuery({
		query: Zc_WorkshopLevelsDocument,
		variables: computed(() => ({
			...pagination.variables.value,
			workshopId: validId.value ? workshopId.value : '0',
			viewerId: viewerId.value ?? 0,
			includeViewer: viewerId.value !== undefined,
		})),
		pause: computed(() => import.meta.server || !workshop.value),
	})
	const levelItems = computed(() => result.data.value?.levelItems)
	const levels = computed(() =>
		(levelItems.value?.nodes ?? []).flatMap((item) => {
			if (!item.level) return []
			return [
				{
					...mapLevelSummary({ ...item.level, levelItems: { nodes: [item] } }),
					levelItemId: item.id,
				},
			]
		}),
	)
	const levelCount = computed(() => levelItems.value?.totalCount)
	const page = computed(() => mapWorkshopPage(levelItems.value?.pageInfo))
	async function prefetch() {
		if (!validId.value) return
		const { data } = await detail
		if (String(data.value?.workshopItem?.workshopId) !== workshopId.value) return
		await result.executeQuery()
	}
	return { detail, workshop, result, levels, levelCount, page, pagination, validId, prefetch }
}
