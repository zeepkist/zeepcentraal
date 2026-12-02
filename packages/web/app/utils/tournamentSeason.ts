import type { TrackTournamentType } from '~/types/tournament'

export function currentTournamentSeason(type: TrackTournamentType, at: Date) {
	const year = at.getUTCFullYear()
	const month = at.getUTCMonth()
	const quarter = Math.floor(month / 3) as 0 | 1 | 2 | 3
	const months = type === 2 ? 1 : type === 0 ? 3 : 12
	const firstMonth = Math.floor(month / months) * months
	return {
		year,
		quarter,
		start: new Date(Date.UTC(year, firstMonth, 1)),
		end: new Date(Date.UTC(year, firstMonth + months, 1)),
	}
}
