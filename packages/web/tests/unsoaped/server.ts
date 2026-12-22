import { unsoapedSnapshot } from '../../shared/unsoaped/data'
import ids from '../../shared/unsoaped/ids.json'
import { featuredTracks } from './featured-tracks'
import { unsoapedFixture, versions } from './fixture'
import names from './snapshot-entities.json'
import images from './snapshot-thumbnails.json'

function documentFor(player: boolean) {
	const source = player ? unsoapedSnapshot.player : unsoapedSnapshot.community
	const d: Record<string, unknown> = {}
	for (const [key, data] of Object.entries(source.values)) {
		const code = ids[key.replace(/^standing-/, '') as keyof typeof ids]
		if (!code) continue
		if (key.startsWith('standing-') && !data[0]) continue
		d[key.startsWith('standing-') ? -code : code] = data
	}
	d[9] = versions.flatMap((version, i) => [version, source.values['gtr-versions']?.[i]])
	if (!player) {
		const lobby = unsoapedFixture.community.chapters
			.flatMap((c) => c.blocks)
			.find((b) => b.id === 'never-race-alone')
		if (lobby?.type === 'chart') {
			const rows = lobby.ranking?.rows ?? []
			d[8] = [
				lobby.points[0]?.label,
				...(lobby.metrics ?? []).map((m) => m.value),
				rows.length,
				...rows.flatMap((r) => [r.to?.split('/').at(-1), r.result.value]),
				...lobby.points.map((p) => p.value),
			]
		}
	}
	return {
		year: source.year,
		stats: {
			v: 1,
			d,
			n: unsoapedFixture.player.player.name,
			through: source.through,
			e: names,
			i: images,
			t: featuredTracks,
		},
	}
}
const community = documentFor(false)
const player = documentFor(true)
function seasonRecap(personal: boolean) {
	const months = [1, 4, 7, 10]
	const d = personal
		? {
				183: months.flatMap((month) => [0, month, Number(month === 10), 12, 1240, 9, 400]),
				184: ['01', '02', '03'].flatMap((week) => [
					0,
					`2024-w${week}`,
					`2024-01-${week}`,
					'a'.repeat(32),
					'Maker',
					5,
					500,
					32.418,
					840,
					32.292,
				]),
				169: [],
			}
		: {
				182: months.flatMap((month) =>
					[1, 2, 3].flatMap((rank) => [
						0,
						month,
						Number(month === 10),
						`7656119800000000${rank}`,
						rank,
						2000 - rank,
					]),
				),
			}
	return {
		year: 2024,
		stats: {
			v: 1,
			d,
			n: 'Racer',
			i: { ['a'.repeat(32)]: 'https://cdn.zeepki.st/assets/blocks/1.avif' },
			e: {
				['a'.repeat(32)]: 'Test track',
				'76561198000000001': 'First',
				'76561198000000002': 'Second',
				'76561198000000003': 'Third',
			},
		},
	}
}
const secondPlayer = {
	...player,
	stats: {
		...player.stats,
		n: 'Second player',
		d: { ...player.stats.d, 89: [null, 32, 0, 20, 10, 40] },
	},
}
Bun.serve({
	hostname: '127.0.0.1',
	port: 4174,
	async fetch(request) {
		if (request.method !== 'POST') return new Response('ready')
		const { variables } = (await request.json()) as {
			variables?: { year?: number; steamId?: string }
		}
		const result =
			variables?.year === 2024
				? seasonRecap(Boolean(variables.steamId))
				: variables?.year && variables.year !== community.year
					? null
					: !variables?.steamId
						? community
						: variables.steamId === unsoapedSnapshot.player.steamId
							? player
							: variables.steamId === '76561198000000002'
								? secondPlayer
								: null
		return Response.json({ data: { unsoapedRecap: result ? JSON.stringify(result) : null } })
	},
})
