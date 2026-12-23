import { useQuery } from '@urql/vue'
import type { Ref } from 'vue'

import { type RoundCover, ZslRoundCoversDocument } from '~/graphql/zslRoundCovers'

function imageUrl(round?: RoundCover) {
	return round?.zslLevels.nodes[0]?.level?.levelItems.nodes[0]?.imageUrl ?? null
}

export function useZslRoundCovers(seasonIds: Ref<number[]>) {
	const result = useQuery({
		query: ZslRoundCoversDocument,
		pause: computed(() => !seasonIds.value.length),
		variables: computed(() => ({ seasonIds: seasonIds.value })),
	})
	const seasons = computed(
		() =>
			new Map(
				result.data.value?.zslSeasons?.nodes.map((season) => [
					season.id,
					imageUrl(season.zslRounds.nodes[0]),
				]),
			),
	)
	const rounds = computed(
		() =>
			new Map(
				result.data.value?.zslSeasons?.nodes.flatMap((season) =>
					season.zslRounds.nodes.map(
						(round) =>
							[
								round.id,
								{
									imageUrl: imageUrl(round),
									competitorCount: round.zslRoundResults.totalCount,
									levelCount: round.zslLevels.totalCount,
								},
							] as const,
					),
				),
			),
	)
	return { result, seasons, rounds }
}
