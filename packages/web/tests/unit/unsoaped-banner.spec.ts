import { expect, it } from 'vitest'

import { bannerState } from '../../app/components/unsoaped/banner'

it('shows the homepage banner from 18 December through 18 January UTC', () => {
	const start = Date.parse('2026-12-18T00:00:00Z')
	const launch = Date.parse('2027-01-01T00:01:00Z')
	const end = Date.parse('2027-01-18T00:00:00Z')
	expect(bannerState(start - 1)).toEqual({ next: start, label: null })
	expect(bannerState(start)).toEqual({ next: launch, label: 'See the countdown' })
	expect(bannerState(launch - 1).label).toBe('See the countdown')
	expect(bannerState(launch)).toEqual({ next: end, label: 'Explore the recap' })
	expect(bannerState(end - 1).label).toBe('Explore the recap')
	expect(bannerState(end)).toEqual({ next: null, label: null })
})
