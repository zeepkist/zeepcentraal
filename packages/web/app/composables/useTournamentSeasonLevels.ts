import { useQuery } from '@urql/vue'

import { seasonLevelsDocument } from '~/graphql/tournamentSeasonLevels'
import type { TrackTournamentType } from '~/types/tournament'

import { mapTournament } from './useTrackTournaments'

export function useTournamentSeasonLevels(
	type: TrackTournamentType,
	season: { start: Date; end: Date },
	now: string,
) {
	const result = useQuery({
		query: seasonLevelsDocument,
		variables: { type, now, start: season.start.toISOString(), end: season.end.toISOString() },
	})
	const events = computed(() =>
		(result.data.value?.events?.nodes ?? []).flatMap((node) => {
			const event = mapTournament(node)
			return event ? [event] : []
		}),
	)
	return { result, events }
}
