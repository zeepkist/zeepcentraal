import { describe, expect, it } from 'vitest'

import { playerFilter, USER_SORTS } from '~/composables/usePlayers'

describe('player rankings', () => {
	it('keeps only ranked players by default', () => {
		expect(playerFilter(USER_SORTS.rank, '')).toEqual({ rank: { notEqualTo: -1 } })
	})

	it('omits empty filters for other sorts', () => {
		for (const sort of Object.values(USER_SORTS)) {
			if (sort !== USER_SORTS.rank) expect(playerFilter(sort, '')).toBeUndefined()
		}
	})

	it('combines rank and name filters', () => {
		expect(playerFilter(USER_SORTS.rank, 'racer')).toEqual({
			rank: { notEqualTo: -1 },
			user: { or: [{ steamName: { includesInsensitive: 'racer' } }] },
		})
	})

	it('matches numeric searches by name or Steam ID', () => {
		expect(playerFilter(USER_SORTS.points, '123')).toEqual({
			user: {
				or: [
					{ steamName: { includesInsensitive: '123' } },
					{ steamId: { equalTo: '123' } },
				],
			},
		})
	})
})
