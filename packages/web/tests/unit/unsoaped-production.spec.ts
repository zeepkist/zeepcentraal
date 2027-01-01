import { describe, expect, it } from 'vitest'

import { decodeRecap } from '../../app/components/unsoaped/decode'
import { formatMetric } from '../../app/components/unsoaped/format'
import { rankAxis } from '../../app/components/unsoaped/rank-axis'
import { renderRecap } from '../../app/components/unsoaped/story-content'
import { storyChapters, type UnsoapedBlock } from '../../app/components/unsoaped/story-schema'
import ids from '../../shared/unsoaped/ids.json'

const steamId = '76561198000000001'
function player(d: Record<string, unknown>): UnsoapedBlock[] {
	const { story } = decodeRecap(
		{ year: 2028, stats: { v: 1, n: 'Test', d: { 169: [], ...d } } },
		steamId,
	)
	return storyChapters(story).flatMap((c) => c.blocks)
}
describe('Published recaps', () => {
	it('links selected levels to results even without new publications', () => {
		const paths = [
			'/totd/2026-06-01',
			'/totw/2026-w12',
			'/totm/2026-03',
			'/super-league/season-7/round-2/level-91',
		]
		const hashes = paths.map((_, i) => String(i).repeat(32))
		const { story } = decodeRecap(
			{
				year: 2026,
				stats: {
					v: 1,
					e: Object.fromEntries(hashes.map((hash, i) => [hash, 'Level ' + i])),
					d: {
						131: [
							4,
							5,
							...hashes.flatMap((hash, i) => [
								hash,
								3 - i,
								i === 0 ? paths.slice(0, 2).join(',') : paths[i],
							]),
						],
						169: [],
					},
				},
			},
			steamId,
		)
		const chapter = storyChapters(story).find((c) => c.id === 'creations')
		expect(chapter?.blocks.map((b) => b.id)).toEqual(['your-competitive-creations'])
		const grid = chapter?.blocks[0]
		if (grid?.type !== 'preview') throw new Error('Missing competition results')
		expect(grid.items.map((item) => item.to)).toEqual(paths)
		expect(grid.items[0]?.panels[0]?.metrics.slice(1)).toMatchObject([
			{ value: 'TOTD 2026-06-01', to: paths[0] },
			{ value: 'TOTW 2026-w12', to: paths[1] },
		])
	})
	it('keeps the ranked playlist in display order and separate from events', () => {
		const ranked = Array.from({ length: 6 }, (_, i) => ({
			Name: 'Level ' + i,
			UID: 'uid' + i,
			Author: 'Creator',
			WorkshopID: 10 - i,
		}))
		const hashes = ranked.map((_, i) => String(i).repeat(32))
		const { story } = decodeRecap({
			year: 2026,
			stats: {
				v: 1,
				ranked,
				e: Object.fromEntries(ranked.map((level, i) => [hashes[i], level.Name])),
				d: { 83: hashes.flatMap((hash, i) => [hash, 20 - i, 50]) },
			},
		})
		const preview = storyChapters(story)
			.flatMap((chapter) => chapter.blocks)
			.find((block) => block.id === 'explore-the-years-tracks')
		if (preview?.type !== 'preview') throw new Error('Missing level preview')
		expect(preview.items.map((item) => item.title)).toEqual(ranked.map((level) => level.Name))
		expect(preview.rankedPlaylist).toEqual(ranked)
		expect(preview.playlist).toBeUndefined()
	})
	it('ranks competition levels by reach and unbeaten times by smallest positive gap', () => {
		const hashes = Array.from({ length: 7 }, (_, i) => String(i).repeat(32))
		const challenger = '76561198000000002'
		const { story } = decodeRecap(
			{
				year: 2026,
				stats: {
					v: 1,
					e: {
						...Object.fromEntries(hashes.map((hash, i) => [hash, 'Level ' + i])),
						[challenger]: 'Racer',
					},
					d: {
						124: [7, 20, 100],
						131: [7, 8, ...hashes.flatMap((hash, i) => [hash, i + 1, 'TOTD, ZSL'])],
						132: [7, ...hashes.flatMap((hash, i) => [hash, challenger, i + 1])],
						169: [],
					},
				},
			},
			steamId,
		)
		const blocks = storyChapters(story).flatMap((chapter) => chapter.blocks)
		const competitive = blocks.find((block) => block.concept === 48)
		const unbeaten = blocks.find((block) => block.concept === 49)
		if (competitive?.type !== 'preview' || unbeaten?.type !== 'preview')
			throw new Error('Missing creator grids')
		expect(competitive.items.map((item) => item.title)).toEqual(
			[6, 5, 4, 3, 2, 1].map((i) => 'Level ' + i),
		)
		expect(competitive.metrics?.map((m) => m.value)).toEqual([7, 8])
		expect(competitive.items[0]?.panels[0]?.metrics.map((m) => m.value)).toEqual([
			7,
			'TOTD, ZSL',
		])
		expect(unbeaten.items.map((item) => item.title)).toEqual(
			[0, 1, 2, 3, 4, 5].map((i) => 'Level ' + i),
		)
		expect(unbeaten.items[0]?.panels[0]?.metrics).toMatchObject([
			{ value: 1, unit: 'milliseconds' },
			{ value: 'Racer', to: '/user/' + challenger },
		])
	})
	it('combines Apex percentile and exclusivity in one player card', () => {
		const blocks = player({ 17: [3, 2, 12.5], 110: [1, 1, 1, 1, 3, 2], 112: [50, 1] })
		expect(blocks.some((b) => b.id === 'your-apex-exclusivity-rate')).toBe(false)
		const apex = blocks.find((b) => b.id === 'beyond-author-time')
		expect(apex?.type === 'stats' && apex.metrics).toMatchObject([
			{ label: 'Top Apex percentile', value: 12.5, unit: 'percent' },
			{ label: 'Apex exclusivity', value: 50, unit: 'percent' },
			{ label: 'Exclusive', value: 1, unit: 'count' },
		])
	})
	it('groups ranked seasons by calendar quarter even without finalized event cards', () => {
		const blocks = player({
			183: [
				2, 1, 0, 12, 1240, 24, 400, 2, 3, 0, 1, 20, 1, 4, 2, 10, 1, 2, 30, 2, 6, 0, 4, 0, 1,
				40, 3, 8, 1, 1, 1, 1, 80, 4, 12,
			],
		})
		const slides = blocks.filter((b) => b.type === 'preview' && b.id.includes('-seasons'))
		expect(slides.map((b) => b.type === 'preview' && b.items.map((i) => i.to))).toEqual([
			['/totd/overall/2028-01', '/totd/overall/2028-03'],
			['/totd/overall/2028-10'],
			['/totw/overall/2028-spring'],
			['/totm/overall/2028'],
		])
		expect(
			slides[0]?.type === 'preview' &&
				slides[0].items[0]?.panels[0]?.metrics.map((m) => m.value),
		).toEqual([12, 400, 'Top 3%', 1240, 24])
		expect(slides[0]?.title).toContain('Winter')
		expect(slides[1]?.title).toContain('Autumn')
		expect(slides[2]?.type === 'preview' && slides[2].items[0]?.title).toBe('Spring 2028')
	})
	it('removes aggregate cards without losing tied ranks on provisional podiums', () => {
		const { story } = decodeRecap({
			year: 2028,
			stats: {
				v: 1,
				e: { [steamId]: 'Leader' },
				d: {
					39: [1, 2, 2, 1, 1],
					182: [
						2,
						12,
						1,
						steamId,
						1,
						100,
						2,
						12,
						1,
						'76561198000000002',
						1,
						100,
						2,
						12,
						1,
						'76561198000000003',
						3,
						50,
					],
				},
			},
		})
		const blocks = storyChapters(story).flatMap((c) => c.blocks)
		expect(blocks.some((b) => b.id === 'track-of-the-day')).toBe(false)
		const slide = blocks.find((b) => b.id === 'track-of-the-day-seasons-q4')
		expect(slide?.type === 'preview' && slide.items[0]?.panels[0]).toMatchObject({
			label: 'Provisional',
			metrics: [
				{ label: '#1 / 100 points', value: 'Leader' },
				{ label: '#1 / 100 points' },
				{ label: '#3 / 50 points' },
			],
		})
	})
	it('shows individual finishes beside season standings without old personal summaries', () => {
		const hash = 'a'.repeat(32)
		const blocks = player({
			156: [1, 1, 1, 1, 1, 1000, 1],
			157: [1],
			158: [1],
			183: [2, 1, 0, 12, 1240, 24, 400],
			184: [
				2,
				'2028-01-03',
				'2028-01-03',
				hash,
				'Maker',
				5,
				500,
				32.418,
				840,
				32.292,
				0,
				'2028-w01',
				'2028-01-01',
				hash,
				'Maker',
				1,
				100,
				35,
				1000,
				35,
				1,
				'2028-01',
				'2028-01-01',
				null,
				null,
				1,
				1,
				20,
				0,
				20,
			],
		})
		expect(blocks.filter((b) => b.id.endsWith('-journey'))).toHaveLength(0)
		expect(blocks.some((b) => b.id.endsWith('-seasons-q1'))).toBe(true)
		const items = blocks.flatMap((b) =>
			b.type === 'preview' && b.id.endsWith('-best-results') ? b.items : [],
		)
		expect(items.map((i) => i.event)).toEqual([
			'/totd/2028-01-03',
			'/totw/2028-w01',
			'/totm/2028-01',
		])
		expect(items[0]).toMatchObject({
			author: 'Maker',
			to: `/level/${hash.toUpperCase()}`,
			panels: [
				{
					label: '3 Jan 2028',
					metrics: [
						{ label: 'Top 1%', value: '#5 of 500' },
						{ unit: 'record-time', value: 32.418, deltaFrom: 32.292 },
						{ value: 840 },
					],
				},
			],
		})
		expect(items[1]?.panels[0]?.metrics[1]).toMatchObject({ value: 35, deltaFrom: 35 })
		expect(items[2]?.panels[0]?.metrics[2]?.value).toBe(0)
	})
	it('keeps zero points and omits missing ranks', () => {
		const ranking = player({ 89: [0, 32, 0, 20, 10, 0] }).find(
			(b) => b.id === 'your-global-ranking',
		)
		expect(ranking?.type === 'comparison' && ranking.metrics.map((m) => m.value)).toEqual([
			32, 0, 20, 10, 0,
		])
	})
	it.each([1, 6])('reads variety totals after %i rows and accepts legacy rows', (count) => {
		const rows = Array.from({ length: count }, (_, i) => [i + 1, i + 1, 10]).flat()
		for (const totals of [[], [1.5, 7]]) {
			const { story } = decodeRecap({
				year: 2026,
				stats: { v: 1, d: { 26: [...rows, ...totals] } },
			})
			const block = storyChapters(story)
				.flatMap((c) => c.blocks)
				.find((b) => b.id === 'big-and-small')
			if (block?.type !== 'ranking') throw new Error('Missing blocks')
			expect(block.ranking).toHaveLength(count)
			expect(block.metrics?.map((m) => m.value) ?? []).toEqual(totals)
		}
	})
	it.each([1, 2, 3])('keeps both Hall of Fame counts with %i winners', (count) => {
		const rows = Array.from({ length: count }, (_, i) => [steamId, i + 1, 5 - i]).flat()
		const { story } = decodeRecap({
			year: 2026,
			stats: { v: 1, e: { [steamId]: 'Test' }, d: { 82: [...rows, 4, 30] } },
		})
		const block = storyChapters(story)[0]?.blocks[0]
		expect(block?.type === 'ranking' && block.ranking).toHaveLength(count)
		expect(block?.type === 'ranking' && block.metrics?.map((m) => m.value)).toEqual([4, 30])
	})
	it('keeps activity and awards across repeated renders without runs', () => {
		const values = {
			'your-year-unsoaped': [null, null, null, 1, 2],
			'your-favourites': [7],
			'your-voting-fingerprint': [1, 2, 0, 0, 1],
			'standing-the-record-machine': [3, 2, 1],
			'standing-the-architect': [2, 3, 2],
			'you-built-it-they-raced-it': [2],
		}
		const original = structuredClone(values)
		const render = (): UnsoapedBlock[] =>
			storyChapters(
				renderRecap(
					{ names: {}, images: {}, tracks: [], versions: [] },
					{ year: 2028, schemaVersion: 2, through: '2028-12-31', values },
					steamId,
				),
			).flatMap((chapter) => chapter.blocks)
		const blocks = render()
		expect(render()).toEqual(blocks)
		expect(values).toEqual(original)
		expect(
			blocks.filter(
				(b) => b.type === 'stats' && b.metrics.some((m) => m.label === 'Personality'),
			),
		).toEqual([])
		const sheet = blocks.at(-1)
		expect(sheet?.type === 'summary' && sheet.metrics.map((m) => m.value)).toEqual([
			2,
			4,
			7,
			1,
			2,
			'The Machine',
		])
	})
	it('shows one personality on the finish sheet when both award groups qualify', () => {
		const blocks = player({
			124: [2],
			169: [3, 4, 1, 2, 1],
			'-43': [4, 2, 1],
			'-65': [2, 1, 1],
		})
		const sheet = blocks.at(-1)
		expect(
			sheet?.type === 'summary' &&
				sheet.metrics.filter((m) => m.label === 'Personality').map((m) => m.value),
		).toEqual(['The Machine'])
	})
	it('keeps IDs unique and rejects unknown formats', () => {
		expect(new Set(Object.values(ids)).size).toBe(Object.keys(ids).length)
		expect(() => decodeRecap({ year: 2026, stats: { v: 99, d: {} } })).toThrow()
	})
	it.each([-10, 0, 10])('only shows positive community growth (%s%%)', (growth) => {
		const { story } = decodeRecap({
			year: 2026,
			stats: { v: 1, d: { 2: [12, 34, growth], 16: [1, 2, 3, 4, 5, 6], 17: [1], 19: [1] } },
		})
		const blocks = storyChapters(story).flatMap((c) => c.blocks)
		const community = blocks.find((b) => b.id === 'a-growing-community')
		expect(community?.type === 'stats' && community.metrics.map((m) => m.value)).toEqual(
			growth > 0 ? [12, 34, growth] : [12, 34],
		)
		expect(blocks.map((b) => b.title)).toEqual([
			'A Growing Community',
			'Medals awarded this year',
			'Medals Earned',
		])
	})
	it('separates logic totals from six levels and shows six creators with their stats', () => {
		const creators = Array.from({ length: 6 }, (_, i) => String(BigInt(steamId) + BigInt(i)))
		const levels = Array.from({ length: 7 }, (_, i) => String(i).padStart(32, '0'))
		const { story } = decodeRecap({
			year: 2026,
			stats: {
				v: 1,
				e: Object.fromEntries([...creators, ...levels].map((key) => [key, 'Name ' + key])),
				d: {
					24: creators.flatMap((key, i) => [key, 60 - i, 90 - i, 20 - i]),
					28: [1, 2, 3, 4],
					34: [120, 30, 4],
					172: levels.flatMap((key, i) => [key, 10 + i]),
				},
			},
		})
		const blocks = storyChapters(story).flatMap((c) => c.blocks)
		expect(blocks.map((b) => b.id)).toEqual([
			'the-people-behind-the-tracks',
			'powered-by-logic',
			'most-complex-levels',
		])
		const [people, totals, complex] = blocks
		expect(people?.type === 'preview' && people.items.map((i) => i.to)).toEqual(
			creators.map((id) => '/user/' + id),
		)
		expect(
			people?.type === 'preview' &&
				people.items.at(-1)?.panels[0]?.metrics.map((m) => m.value),
		).toEqual([55, 85, 15])
		expect(totals?.type === 'stats' && totals.metrics.map((m) => m.value)).toEqual([120, 30, 4])
		expect(
			complex?.type === 'preview' && complex.items.map((i) => i.panels[0]?.metrics[0]?.value),
		).toEqual([16, 15, 14, 13, 12, 11])
	})
	it('separates seasons, round results and creators using the season ID', () => {
		const { story } = decodeRecap({
			year: 2028,
			stats: {
				v: 1,
				n: 'Test',
				e: { [steamId]: 'Racer' },
				d: {
					180: [9, 1, 10, 6],
					176: [9, steamId, 1, 500, 1, 1, 10, steamId, 1, 320, 0, 1],
					177: [
						9,
						'Season 9',
						5,
						'Finale',
						12,
						100,
						steamId,
						10,
						'Season 10',
						1,
						'Opening',
						14,
						80,
						null,
					],
					178: [10, steamId, 1, 3],
				},
			},
		})
		const blocks = storyChapters(story).flatMap((c) => c.blocks)
		expect(blocks.map((b) => b.title)).toEqual([
			'Season 9 Highlights',
			'Season 9 Rounds',
			'Season 10 Highlights',
			'Season 10 Creators',
			'Season 10 Rounds',
		])
		const [first, rounds, second, creators] = blocks
		expect(first?.description).toContain('Final standings')
		expect(second?.description).toContain('1 of 6')
		expect(rounds?.type === 'preview' && rounds.items[0]?.title).toBe('Finale')
		expect(first?.type === 'ranking' && first.ranking[0]?.result.value).toBe(500)
		expect(second?.type === 'ranking' && second.ranking[0]?.result.value).toBe(320)
		expect(
			rounds?.type === 'preview' && rounds.items[0]?.panels[0]?.metrics.map((m) => m.value),
		).toEqual([12, 100, 'Racer'])
		expect(creators?.type === 'ranking' && creators.ranking[0]?.result.value).toBe(3)
	})
	it('splits player journeys by season and hides empty victories and podiums', () => {
		const blocks = player({
			179: [
				7,
				'Season 7',
				6,
				6,
				6,
				3961,
				1,
				1,
				2.33,
				3,
				5,
				8,
				'Season 8',
				2,
				6,
				1,
				400,
				25,
				10,
				10,
				0,
				0,
			],
		})
		expect(blocks.slice(0, 4).map((b) => b.title)).toEqual([
			'Your Super League Journey in Season 7',
			'Your Season 7 Highlights',
			'Your Super League Journey in Season 8',
			'Your Season 8 Highlights',
		])
		const [first, , second, last] = blocks
		expect(first?.type === 'stats' && first.metrics.map((m) => m.value)).toEqual([6, 3961, 1])
		expect(second?.description).toContain('2 of 6')
		expect(last?.type === 'stats' && last.metrics.map((m) => m.value)).toEqual([10, 10])
	})
	it('shows only entered rounds per season and omits missing or zero results', () => {
		const blocks = player({
			179: [
				7,
				'Season 7',
				6,
				6,
				1,
				300,
				10,
				3,
				3,
				0,
				1,
				8,
				'Season 8',
				2,
				6,
				1,
				0,
				80,
				80,
				80,
				0,
				0,
			],
			181: [7, 6, 'Final', 3, 300, 9, 8, 1, 'Opener', 80, 0, null],
		})
		expect(
			blocks.flatMap((b) =>
				b.type === 'preview'
					? b.items.map((item) => [
							b.title,
							item.title,
							item.panels[0]?.label,
							item.panels[0]?.metrics.map((m) => m.value),
						])
					: [],
			),
		).toEqual([
			['Your Season 7 Rounds', 'Final', 'Round 6', [3, 300, 9]],
			['Your Season 8 Rounds', 'Opener', 'Round 1', [80]],
		])
	})
	it('shows three contest levels and keeps repeated tournament levels in both margin lists', () => {
		const ids = ['a', 'b', 'c'].map((key) => key.repeat(32))
		const finishes = [3, 0, 2].flatMap((series, i) => [
			ids[0],
			series,
			'Event',
			i + 0.5,
			steamId,
			'76561198000000002',
		])
		const { story } = decodeRecap({
			year: 2028,
			stats: {
				v: 1,
				e: Object.fromEntries(ids.map((key) => [key, 'Level'])),
				d: {
					173: ids.flatMap((key, i) => [key, 10 + i]),
					38: ids,
					174: finishes,
					175: finishes,
				},
			},
		})
		const blocks = storyChapters(story).flatMap((c) => c.blocks)
		expect(blocks.map((b) => b.id)).toEqual([
			'most-voted-contest-levels',
			'award-winning-tracks',
			'down-to-the-millisecond',
			'largest-tournament-margins',
		])
		const [voted, winners, closest, largest] = blocks
		expect(
			winners?.type === 'preview' &&
				winners.ranked &&
				winners.items.map((item) => item.panels[0]?.metrics[0]?.value),
		).toEqual(['Level Layout', 'Decoration', 'Overall'])
		expect(
			voted?.type === 'preview' &&
				voted.items.map((item) => item.panels[0]?.metrics[0]?.value),
		).toEqual([12, 11, 10])
		expect(
			closest?.type === 'preview' && closest.items.map((item) => item.panels[0]?.label),
		).toEqual(['ZSL Event', 'Track of the Week Event', 'Track of the Day Event'])
		expect(largest?.type === 'preview' && largest.items).toHaveLength(3)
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
		expect(blocks.some((b) => b.id === 'your-year-on-year-growth')).toBe(false)
		expect(blocks.some((b) => b.id === 'your-biggest-creation')).toBe(false)
	})
	it('shows positive growth, six ranked PBs and nonzero rating buckets only', () => {
		const blocks = player({
			99: [5, -9, 0, null],
			102: Array.from({ length: 6 }, (_, i) => ['track' + i, i + 1, 80 - i]).flat(),
			103: [1],
			111: [1],
			112: [50, 1, 2],
			124: [1],
			130: [0, 2, 1, 0, 3],
			160: [1],
		})
		expect(blocks.some((b) => [17, 26, 79].includes(b.concept))).toBe(false)
		const growth = blocks.find((b) => b.id === 'your-year-on-year-growth')
		expect(growth?.type === 'comparison' && growth.metrics.map((m) => m.value)).toEqual([5])
		const best = blocks.find((b) => b.id === 'your-most-valuable-personal-bests')
		expect(best?.type === 'ranking' && best.ranking).toHaveLength(6)
		const votes = blocks.find((b) => b.id === 'a-little-love-goes-a-long-way')
		expect(votes?.type === 'chart' && votes.style).toBe('ratings')
		expect(votes?.type === 'chart' && votes.points.map((p) => p.label)).toEqual([
			'-',
			'0',
			'++',
		])
		const apex = blocks.find((b) => b.id === 'beyond-author-time')
		expect(apex?.type === 'stats' && apex.metrics.map((m) => m.value)).toEqual([50, 1])
	})
	it.each([
		[0, 'Tied with the World Record'],
		[1000, '1 s'],
		[662.16, '0.66 s'],
		[100, '0.1 s'],
		[99.991, '0.1 s'],
		[99.99, '99.99 ms'],
		[0.09999, '99.99 μs'],
		[0.00009999, '99.99 ns'],
		[48.0004, '48 ms'],
		[1, '1 ms'],
		[0.080108642578125, '80.11 μs'],
		[0.001, '1 μs'],
		[0.99564, '1 ms'],
		[0.1, '0.1 ms'],
		[0.000480004, '0.48 μs'],
		[0.0001, '0.1 μs'],
		[0.000099, '99 ns'],
		[0.0000026, '2.6 ns'],
	] as const)('formats world record gaps of %s ms', (gap, label) => {
		const close = player({ 106: ['track', gap] }).find((b) => b.id === 'so-close')
		const metric = close?.type === 'stats' && close.metrics.at(-1)
		expect(metric && formatMetric(metric)).toBe(label)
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
	it('omits zero medals and keeps the correct labels', () => {
		const cabinet = player({ 110: [0, 5, 0, 0, 4, 0] }).find(
			(b) => b.id === 'your-trophy-cabinet',
		)
		expect(cabinet?.type === 'chart' && cabinet.points).toEqual([
			{ label: 'Silver', value: 5 },
			{ label: 'Expert', value: 4 },
		])
	})
	it('bounds the inverted rank chart with the next even numbers', () => {
		expect(rankAxis([44, 54, 41, 69, 73]).domain).toEqual([-74, -40])
		expect(rankAxis([8, 8]).domain).toEqual([-10, -6])
		expect(rankAxis([1, 1]).ticks).toEqual([-2, -1])
	})
	it('keeps zero award scores before percentiles', () => {
		const blocks = player({ '-43': [0, 2, 2] })
		expect(blocks.find((b) => b.id === 'your-podium-finishes')).toMatchObject({
			ranking: [{ result: { value: 0 } }],
		})
		expect(blocks.find((block) => block.id === 'standing-the-record-machine')).toMatchObject({
			metrics: [{ value: 0 }, { unit: 'percent' }],
		})
	})
	it('shows award standings and year comparison before award results and recap', () => {
		const blocks = player({ '-43': [10, 1, 1], '-47': [5, 2, 2], 168: [2, 1, 1] })
		expect(blocks.map((block) => block.id)).toEqual([
			'standing-the-explorer',
			'standing-the-record-machine',
			'your-year-compared',
			'your-community-awards',
			'your-podium-finishes',
			'your-year-unsoaped',
		])
		const won = blocks.find((b) => b.id === 'your-community-awards')
		expect(won?.type === 'ranking' && won.ranking[0]?.name).toBe('The Machine')
	})
})
