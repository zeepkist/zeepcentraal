import { gql } from '@urql/vue'
import type { Zc_ZslSeasonsQuery, Zc_ZslSeasonsQueryVariables } from '@zeepkist/graphql/generated'

type SeasonConnection = NonNullable<Zc_ZslSeasonsQuery['zslSeasons']>
type SeasonNode = SeasonConnection['edges'][number]['node']
type SeasonShowcaseNode = SeasonNode & { coverRound: { nodes: RoundCoverMedia[] } }
type SeasonShowcaseConnection = Omit<SeasonConnection, 'edges'> & {
	edges: { node: SeasonShowcaseNode }[]
}

export type RoundCoverMedia = {
	zslLevels: {
		nodes: { level: { levelItems: { nodes: { imageUrl: string | null }[] } } | null }[]
	}
}

export type RoundCover = RoundCoverMedia & {
	id: number
	zslRoundResults: { totalCount: number }
	zslLevels: { totalCount: number }
}

export const ZslRoundCoversDocument = gql<
	{ zslSeasons: { nodes: { id: number; zslRounds: { nodes: RoundCover[] } }[] } | null },
	{ seasonIds: number[] }
>`
	query ZC_ZslRoundCovers($seasonIds: [Int!]!) {
		zslSeasons(first: 13, filter: { id: { in: $seasonIds } }) {
			nodes {
				id
				zslRounds(first: 6, orderBy: [ROUND_ASC]) {
					nodes {
						id
						zslRoundResults(first: 0) {
							totalCount
						}
						zslLevels(first: 1, orderBy: [ID_ASC]) {
							totalCount
							nodes {
								level {
									levelItems(
										first: 1
										filter: { deleted: { equalTo: false } }
										orderBy: [UPDATED_AT_DESC]
									) {
										nodes {
											imageUrl
										}
									}
								}
							}
						}
					}
				}
			}
		}
	}
`

export const ZslSeasonsShowcaseDocument = gql<
	{
		zslSeasons: SeasonShowcaseConnection | null
		latest?: { nodes: SeasonShowcaseNode[] } | null
	},
	Zc_ZslSeasonsQueryVariables & { includeLatest: boolean }
>`
	fragment ZC_ZslSeasonShowcase on ZslSeason {
		id
		name
		startDate
		endDate
		zslSeasonResults(first: 0) {
			totalCount
		}
		zslRounds(first: 6, orderBy: [ROUND_ASC]) {
			nodes {
				id
			}
		}
		coverRound: zslRounds(first: 1, orderBy: [ROUND_ASC]) {
			nodes {
				zslLevels(first: 1, orderBy: [ID_ASC]) {
					nodes {
						level {
							levelItems(
								first: 1
								filter: { deleted: { equalTo: false } }
								orderBy: [UPDATED_AT_DESC]
							) {
								nodes {
									imageUrl
								}
							}
						}
					}
				}
			}
		}
	}

	query ZC_ZslSeasonsShowcase(
		$first: Int
		$after: Cursor
		$last: Int
		$before: Cursor
		$includeLatest: Boolean!
	) {
		zslSeasons(
			first: $first
			after: $after
			last: $last
			before: $before
			orderBy: [START_DATE_DESC]
		) {
			edges {
				node {
					...ZC_ZslSeasonShowcase
				}
			}
			pageInfo {
				startCursor
				endCursor
				hasNextPage
				hasPreviousPage
			}
			totalCount
		}
		latest: zslSeasons(first: 1, orderBy: [START_DATE_DESC]) @include(if: $includeLatest) {
			nodes {
				...ZC_ZslSeasonShowcase
			}
		}
	}
`
