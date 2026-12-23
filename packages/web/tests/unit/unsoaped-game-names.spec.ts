import { describe, expect, it } from 'vitest'

import { gameName, splitGameName } from '../../app/components/unsoaped/game-names'

describe('Unsoaped game names', () => {
	it('looks up source IDs and preserves unknown IDs', () => {
		expect(gameName('block', 47)).toBe('Normal Tree (Block #47)')
		expect(gameName('paint', 0)).toBe('Concrete Beige (Paint #0)')
		expect(gameName('paint', 99999)).toBe('Paint #99999')
	})

	it('separates names from IDs in combinations', () => {
		expect(splitGameName(`${gameName('block', 47)} + ${gameName('paint', 0)}`)).toEqual({
			name: 'Normal Tree + Concrete Beige',
			ids: 'Block #47 + Paint #0',
		})
	})
})
