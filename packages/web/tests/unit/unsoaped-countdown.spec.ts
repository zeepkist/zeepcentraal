import { expect, it } from 'vitest'

import { countdown } from '../../app/components/unsoaped/countdown'

const launch = Date.parse('2027-01-01T00:01:00Z')

it('keeps the last second visible until launch and holds at zero afterwards', () => {
	expect(countdown(launch - 90061000)).toEqual(['01', '01', '01', '01'])
	expect(countdown(launch - 3600000)).toEqual(['01', '00', '00'])
	expect(countdown(launch - 1)).toEqual(['00', '01'])
	expect(countdown(launch)).toEqual(['00', '00'])
	expect(countdown(launch + 60000)).toEqual(['00', '00'])
})
