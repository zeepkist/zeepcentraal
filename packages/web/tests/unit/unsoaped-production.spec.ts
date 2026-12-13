import { describe, expect, it } from 'vitest'
import { decodeRecap } from '../../app/components/unsoaped/decode'
import { storyChapters } from '../../app/components/unsoaped/story-schema'
import ids from '../../shared/unsoaped/ids.json'

const steamId = '76561198000000001'
function player(d: Record<string, unknown>) {
	const { story } = decodeRecap(
		{ year: 2028, stats: { v: 1, n: 'Test', d: { 169: [], ...d } } },
		steamId,
	)
	return storyChapters(story).flatMap((c) => c.blocks)
}
describe('Published recaps', () => {
	it('keeps IDs unique and rejects unknown formats', () => {
		expect(new Set(Object.values(ids)).size).toBe(Object.keys(ids).length)
		expect(() => decodeRecap({ year: 2026, stats: { v: 99, d: {} } })).toThrow()
	})
	it('reads actual versions and removes empty player values', () => {
		const blocks = player({
			9: ['3.42.0', 1, '3.42.1', 2],
			88: [3, 0, null, 1],
			99: [-50],
			124: [0],
			135: ['missing', 0],
		})
		const chart = blocks.find((b) => b.id === 'gtr-versions')
		expect(chart?.type === 'chart' && chart.points).toEqual([{ label: '3.42', value: 3 }])
		const counts = blocks.find((b) => b.id === 'your-year-in-numbers')
		expect(counts?.type === 'stats' && counts.metrics.map((m) => m.value)).toEqual([3, 1])
		expect(blocks.some((b) => b.id === 'your-year-on-year-growth')).toBe(true)
		expect(blocks.some((b) => b.id === 'your-biggest-creation')).toBe(false)
	})
	it.each([
		[124, 'you-built-it-they-raced-it'],
		[148, 'your-voting-fingerprint'],
		[170, 'your-favourites'],
		[151, 'your-competitive-year'],
	] as const)('includes activity without racing for %s', (code, id) => {
		const blocks = player({ [code]: [1] })
		expect(blocks.map((b) => b.id)).toContain(id)
		expect(blocks.at(-1)?.title).toBe('2028 Unsoaped')
		expect(blocks.some((b) => b.id === 'your-year-in-numbers')).toBe(false)
	})
	it('uses generated award places and omits empty award cards', () => {
		const blocks = player({ '-43': [10, 1, 1], '-47': [5, 2, 2] })
		const won = blocks.find((b) => b.id === 'your-community-awards')
		expect(won?.type === 'ranking' && won.ranking[0]?.name).toBe('The Machine')
		expect(blocks.some((b) => b.id === 'your-near-misses')).toBe(false)
	})
})
