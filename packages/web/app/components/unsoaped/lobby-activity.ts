import type { UnsoapedBlock, UnsoapedMetric } from './story-schema'

type Chart = Extract<UnsoapedBlock, { type: 'chart' }>
const dayMs = 86_400_000

export function lobbyActivity(
	copy: Pick<Chart, 'id' | 'title' | 'description' | 'concept'>,
	values: (string | number | null)[],
	through: string,
	nameFor: (id: string) => string | undefined,
): Chart {
	const start = Date.parse(String(values[0]))
	const days = Array.from({ length: (Date.parse(through) - start) / dayMs + 1 }, (_, index) =>
		new Date(start + index * dayMs).toISOString().slice(0, 10),
	)
	const metrics: UnsoapedMetric[] = [
		{ label: 'Online rooms', unit: 'count', value: Number(values[1]) },
		{ label: 'Unique hosts', unit: 'count', value: Number(values[2]) },
		{ label: 'Largest room (players)', unit: 'count', value: Number(values[3]) },
		{ label: 'Average room duration', unit: 'seconds', value: Number(values[4]) },
		{ label: 'Average levels per room', unit: 'count', value: Number(values[5]) },
		{ label: 'Most levels in one room', unit: 'count', value: Number(values[6]) },
	]
	const count = Number(values[7])
	const hosts = Array.from(
		{ length: count },
		(_, i) => [String(values[8 + i * 2]), Number(values[9 + i * 2])] as const,
	)
	const points = days.map((label, i) => ({ label, value: Number(values[8 + count * 2 + i]) }))
	return {
		...copy,
		type: 'chart',
		style: 'calendar',
		unit: 'count',
		points,
		metrics,
		ranking: hosts.length
			? {
					title: 'Top hosts by rooms opened',
					rows: hosts.map(([id, value], index) => ({
						name: nameFor(id) ?? 'Guest host',
						to: nameFor(id) ? `/user/${id}` : undefined,
						place: index + 1,
						result: { label: 'Rooms hosted', unit: 'count', value },
					})),
				}
			: undefined,
	}
}
