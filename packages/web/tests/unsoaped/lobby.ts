import type { UnsoapedBlock, UnsoapedMetric } from '../../app/components/unsoaped/story-schema'

type Chart = Extract<UnsoapedBlock, { type: 'chart' }>
type Room = { host: string; day: string; players: number; seconds: number; levels: number }
const zeepCentraal = '76561198679467221'
const dayMs = 86_400_000

// Expand the sample totals deterministically. No live lobby data is read.
function* sampleRooms(values: (string | number | null)[], days: string[]): Generator<Room> {
	const [, largest, sessions, hosts, ...featured] = values
	if (typeof largest !== 'number' || typeof sessions !== 'number' || typeof hosts !== 'number')
		return
	let seed = 20260821
	const random = (limit: number) => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
		return Math.floor((seed / 2 ** 32) * limit)
	}
	const dates = days.flatMap((day) =>
		[0, 6].includes(new Date(day).getUTCDay()) ? [day, day] : [day],
	)
	for (let i = 0; i < sessions; i++) {
		const hostIndex = i < hosts ? i : random(10) === 0 ? random(featured.length) : random(hosts)
		const host = String(featured[hostIndex] ?? `sample-${hostIndex}`)
		const day = dates[random(dates.length)]
		if (!day) return
		const levels = 1 + random(12) + (i % 67 === 0 ? random(45) : 0)
		yield {
			host,
			day,
			players: i === 0 ? largest : 1 + random(largest),
			levels,
			seconds: levels * (120 + random(420)),
		}
	}
}

export function summarizeRooms(days: string[], rooms: Iterable<Room>) {
	const activity = new Map(days.map((day) => [day, 0]))
	const hosts = new Map<string, number>()
	let sessions = 0
	let seconds = 0
	let levels = 0
	let mostLevels = 0
	let largest = 0
	for (const room of rooms) {
		const count = activity.get(room.day)
		if (room.host === zeepCentraal || count === undefined) continue
		activity.set(room.day, count + 1)
		hosts.set(room.host, (hosts.get(room.host) ?? 0) + 1)
		sessions++
		seconds += room.seconds
		levels += room.levels
		mostLevels = Math.max(mostLevels, room.levels)
		largest = Math.max(largest, room.players)
	}
	const metrics: UnsoapedMetric[] = [
		{ label: 'Online rooms', unit: 'count', value: sessions },
		{ label: 'Unique hosts', unit: 'count', value: hosts.size },
		{ label: 'Largest room (players)', unit: 'count', value: largest },
		{
			label: 'Average room duration',
			unit: 'seconds',
			value: sessions ? seconds / sessions : 0,
		},
		{
			label: 'Average levels per room',
			unit: 'count',
			value: sessions ? levels / sessions : 0,
		},
		{ label: 'Most levels in one room', unit: 'count', value: mostLevels },
	]
	return {
		points: Array.from(activity, ([label, value]) => ({ label, value })),
		metrics,
		hosts: Array.from(hosts)
			.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
			.slice(0, 3),
	}
}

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
	const { points, metrics, hosts } = summarizeRooms(days, sampleRooms(values, days))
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
