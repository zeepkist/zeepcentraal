import { gql } from '@urql/vue'
import {
	type Zc_TrackTournamentSummaryFragment,
	Zc_TrackTournamentSummaryFragmentDoc,
} from '@zeepkist/graphql/generated'

import type { TrackTournamentType } from '~/types/tournament'

export const seasonLevelsDocument = gql<
	{ events: { nodes: Zc_TrackTournamentSummaryFragment[] } | null },
	{ type: TrackTournamentType; start: string; end: string; now: string }
>`
	query ZC_TournamentSeasonLevels(
		$type: Int!
		$start: Datetime!
		$end: Datetime!
		$now: Datetime!
	) {
		events: trackTournaments(
			filter: {
				type: { equalTo: $type }
				startAt: { greaterThanOrEqualTo: $start, lessThan: $end, lessThanOrEqualTo: $now }
			}
			orderBy: [START_AT_DESC, ID_DESC]
		) {
			nodes {
				...ZC_TrackTournamentSummary
			}
		}
	}
	${Zc_TrackTournamentSummaryFragmentDoc}
`
