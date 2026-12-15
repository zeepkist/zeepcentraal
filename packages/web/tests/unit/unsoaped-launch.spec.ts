import { afterEach, expect, it, vi } from 'vitest'
import { launchTime } from '../../app/components/unsoaped/countdown'

afterEach(() => {
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
})

it('redirects personal recaps only before launch', async () => {
	const redirect = vi.fn(() => 'redirected')
	vi.stubGlobal('navigateTo', redirect)
	vi.stubGlobal('defineNuxtRouteMiddleware', (guard: unknown) => guard)
	const { default: guard } = (await import(
		'../../app/middleware/unsoaped-launch'
	)) as unknown as {
		default: () => unknown
	}
	const now = vi.spyOn(Date, 'now').mockReturnValue(launchTime - 1)
	expect(guard()).toBe('redirected')
	expect(redirect).toHaveBeenCalledWith('/unsoaped', { replace: true })
	now.mockReturnValue(launchTime)
	expect(guard()).toBeUndefined()
	expect(redirect).toHaveBeenCalledTimes(1)
})
