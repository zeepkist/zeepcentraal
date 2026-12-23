import { useQuery } from '@urql/vue'
import {
	Zc_OgTrackTournamentDocument,
	Zc_OgTrackTournamentIndexDocument,
} from '@zeepkist/graphql/generated'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useOgLevelDetailData } from '../../app/composables/useOgCoreData'
import {
	useOgSuperLeagueLevelData,
	useOgTrackTournamentData,
} from '../../app/composables/useOgEventData'

vi.mock('@urql/vue', () => ({ useQuery: vi.fn() }))

const query = vi.mocked(useQuery)
const item = { name: 'Track', imageUrl: null, author: { steamName: 'Author' } }
const level = { publiclyVisible: true, levelItems: { nodes: [item] } }

function respond(data: unknown) {
	query.mockReturnValue({ data: { value: data } } as ReturnType<typeof useQuery>)
}

beforeEach(() => query.mockReset())

describe('OG image data', () => {
	it('returns public level metadata even when no artwork exists', async () => {
		respond({ levelByXxHash: level })
		await expect(useOgLevelDetailData('track')).resolves.toEqual(item)
	})

	it('hides metadata for private and missing levels', async () => {
		respond({ levelByXxHash: { ...level, publiclyVisible: false } })
		await expect(useOgLevelDetailData('hidden')).resolves.toBeUndefined()
		respond({ levelByXxHash: null })
		await expect(useOgLevelDetailData('missing')).resolves.toBeUndefined()
	})

	it.each(['season-2/round-3/level-4', 'season-1/round-2/level-4'])(
		'hides Super League level metadata for a mismatched event (%s)',
		async (slug) => {
			respond({ zslLevel: { round: { seasonId: 1, round: 3 }, level } })
			expect((await useOgSuperLeagueLevelData(slug)).item).toBeUndefined()
		},
	)

	it('returns metadata for a matching Super League event', async () => {
		respond({
			zslLevel: {
				round: { seasonId: 1, round: 3, name: 'Final', season: { name: 'First season' } },
				level,
			},
		})
		await expect(useOgSuperLeagueLevelData('season-1/round-3/level-4')).resolves.toMatchObject({
			seasonName: 'First season',
			roundName: 'Final',
			item,
		})
	})

	it('prefers active, upcoming, then latest for legacy tournament index URLs', async () => {
		const active = { slug: '2026-w49' }
		const future = { slug: '2026-w50' }
		const history = { slug: '2026-w48' }
		const data = {
			active: { nodes: [active] },
			future: { nodes: [future] },
			history: { nodes: [history] },
		}
		respond(data)
		await expect(useOgTrackTournamentData(0, 'totw')).resolves.toEqual(active)
		respond({ ...data, active: null })
		await expect(useOgTrackTournamentData(0, 'totw')).resolves.toEqual(future)
		respond({ ...data, active: null, future: null })
		await expect(useOgTrackTournamentData(0, 'totw')).resolves.toEqual(history)
		expect(query).toHaveBeenLastCalledWith({
			query: Zc_OgTrackTournamentIndexDocument,
			variables: { type: 0, now: expect.any(String) },
		})
	})

	it('uses the featured event slug for a direct lookup and skips invalid slugs', async () => {
		respond({ trackTournamentByTypeAndSlug: { slug: '2026-w49' } })
		await useOgTrackTournamentData(0, '2026-w49')
		expect(query).toHaveBeenCalledWith({
			query: Zc_OgTrackTournamentDocument,
			variables: { type: 0, slug: '2026-w49' },
		})
		await expect(useOgTrackTournamentData(0, 'no-event')).resolves.toBeUndefined()
		await useOgSuperLeagueLevelData('invalid')
		expect(query).toHaveBeenCalledTimes(1)
	})
})
