import type { TrackTournamentType } from '~/types/tournament'

const quarters = ['winter', 'spring', 'summer', 'autumn'] as const

export function tournamentSeasonName(quarter: TournamentSeason['quarter']) {
	const name = quarters[quarter]
	return name.charAt(0).toUpperCase() + name.slice(1)
}

export function currentTournamentSeason(type: TrackTournamentType, at: Date) {
	const year = at.getUTCFullYear()
	const month = at.getUTCMonth()
	const quarter = Math.floor(month / 3) as 0 | 1 | 2 | 3
	const months = type === 2 ? 1 : type === 0 ? 3 : 12
	const firstMonth = Math.floor(month / months) * months
	const slug =
		type === 2
			? `${year}-${String(month + 1).padStart(2, '0')}`
			: type === 0
				? `${year}-${quarters[quarter]}`
				: String(year)
	return {
		slug,
		year,
		quarter,
		start: new Date(Date.UTC(year, firstMonth, 1)),
		end: new Date(Date.UTC(year, firstMonth + months, 1)),
	}
}

export type TournamentSeason = ReturnType<typeof currentTournamentSeason>

export function parseTournamentSeason(type: TrackTournamentType, slug: string) {
	const [year, part] = slug.split('-')
	const month =
		type === 0
			? quarters.findIndex((name) => name === part) * 3
			: type === 2
				? Number(part) - 1
				: 0
	const season = currentTournamentSeason(type, new Date(Date.UTC(Number(year), month, 1)))
	return /^\d{4}(?:-|$)/.test(slug) && season.slug === slug ? season : undefined
}

export function tournamentSeasons(
	type: TrackTournamentType,
	now: string,
	data: {
		active?: { nodes: { startAt: unknown }[] } | null
		seasons?: { nodes: { periodStart: unknown }[] } | null
	},
) {
	const active = currentTournamentSeason(
		type,
		new Date(String(data.active?.nodes[0]?.startAt ?? now)),
	)
	const past = (data.seasons?.nodes ?? []).map((row) =>
		currentTournamentSeason(type, new Date(String(row.periodStart))),
	)
	return [active, ...past.filter((season) => season.start < active.start)] as const
}
