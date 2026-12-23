import type { SuperLeagueVoteSnapshot } from '~/types/superLeagueVote'
export type { SuperLeagueVoteCandidate, SuperLeagueVoteSnapshot } from '~/types/superLeagueVote'

export function useSuperLeagueVote(
	roundId: MaybeRef<number | undefined> = undefined,
	enabled: MaybeRef<boolean> = true,
) {
	const read = useSuperLeagueRead<SuperLeagueVoteSnapshot | null>('vote', roundId, enabled)
	return {
		snapshot: read.data,
		pending: read.pending,
		resolved: read.resolved,
		error: read.error,
		refresh: read.refresh,
		initial: read.initial,
	}
}
