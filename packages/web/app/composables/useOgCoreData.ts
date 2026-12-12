import { useQuery } from '@urql/vue'
import { Zc_OgLevelDocument, Zc_OgUserDocument } from '@zeepkist/graphql/generated'

export async function useOgLevelDetailData(slug: string) {
	const query = useQuery({ query: Zc_OgLevelDocument, variables: { xxHash: slug } })
	await query
	const level = query.data.value?.levelByXxHash
	return level?.publiclyVisible ? level.levelItems.nodes[0] : undefined
}

export async function useOgUserDetailData(slug: string) {
	const query = useQuery({
		query: Zc_OgUserDocument,
		variables: { steamId: slug },
		pause: !/^\d{1,20}$/.test(slug),
	})
	if (!query.isPaused.value) await query
	return query.data.value?.users?.nodes[0]
}
