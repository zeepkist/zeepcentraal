// Negative coordinates put first place above second place.
export function rankAxis(ranks: number[]) {
	const top = 2 * (Math.ceil(Math.min(...ranks) / 2) - 1)
	const bottom = 2 * (Math.floor(Math.max(...ranks) / 2) + 1)
	const step = 2 * Math.ceil((bottom - top) / 10)
	const ticks: number[] = []
	for (let rank = bottom; rank > top; rank -= step) ticks.push(-rank)
	// Zero provides headroom for first place but is not a leaderboard position.
	ticks.push(top === 0 ? -1 : -top)
	return { domain: [-bottom, -top] as [number, number], ticks }
}
