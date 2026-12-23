import { beforeEach, describe, expect, it, vi } from 'vitest'

import { recordPointsRatio } from '../../app/utils/recordHistoryColumns'

const mocks = vi.hoisted(() => ({
	body: vi.fn(),
	sameOrigin: vi.fn(),
	session: vi.fn(),
	graphql: vi.fn(),
	backend: vi.fn(),
	status: vi.fn(),
}))

vi.mock('nuxt/server', () => ({
	defineEventHandler: (handler: unknown) => handler,
	createError: (error: object) => error,
	readBody: mocks.body,
	getRequestHeader: () => 'fake=fixture',
	setResponseStatus: mocks.status,
}))
vi.mock('@zeepkist/database/services', () => ({
	getWebSession: vi.fn(),
	getRefreshableWebSession: vi.fn(),
}))
vi.mock('../../server/utils/request', () => ({ assertSameOrigin: mocks.sameOrigin }))
vi.mock('../../server/utils/session', () => ({ resolveVerifiedSession: mocks.session }))
vi.mock('../../server/utils/graphql', () => ({ fetchGraphql: mocks.graphql }))
vi.mock('../../server/utils/backend', () => ({
	refreshWebAuth: vi.fn(),
	fetchAuthenticatedBackend: mocks.backend,
}))

describe('level rating handler', () => {
	const event = { res: { headers: new Headers() } }
	const hash = '0123456789ABCDEF0123456789ABCDEF'
	const submit = async () =>
		(await import('../../server/api/level/vote.post')).default(event as never)

	beforeEach(() => {
		vi.resetAllMocks()
		mocks.body.mockResolvedValue({ hash, value: -2 })
		mocks.session.mockResolvedValue({ session: { id: 42 } })
		mocks.graphql.mockResolvedValue({
			levelByXxHash: {
				publiclyVisible: true,
				personalBestGlobals: { nodes: [{ userId: 42 }] },
			},
		})
	})

	it('rejects invalid values before resolving the session', async () => {
		mocks.body.mockResolvedValue({ hash, value: 1.5 })
		await expect(submit()).rejects.toMatchObject({ status: 400 })
		expect(mocks.session).not.toHaveBeenCalled()
	})

	it('never forwards a rating for an anonymous player or one without a PB', async () => {
		mocks.session.mockResolvedValueOnce({ session: null })
		await expect(submit()).rejects.toMatchObject({ status: 401 })
		mocks.graphql.mockResolvedValueOnce({
			levelByXxHash: { publiclyVisible: true, personalBestGlobals: { nodes: [] } },
		})
		await expect(submit()).rejects.toMatchObject({ status: 403 })
		expect(mocks.backend).not.toHaveBeenCalled()
	})

	it('forwards a valid rating for the verified user through the established backend contract', async () => {
		await submit()
		expect(mocks.sameOrigin).toHaveBeenCalledWith(event)
		expect(mocks.graphql).toHaveBeenCalledWith(expect.anything(), { hash, userId: 42 })
		expect(mocks.backend).toHaveBeenCalledWith(event, '/vote/submit', {
			method: 'POST',
			cookieHeader: 'fake=fixture',
			body: { Hash: hash, Value: -2 },
		})
		expect(mocks.status).toHaveBeenCalledWith(event, 204)
	})
})

it('computes record percentages from raw values and suppresses invalid bases', () => {
	expect(recordPointsRatio(0.5, 2)).toBe(0.25)
	expect(recordPointsRatio(0, 60)).toBe(0)
	expect(recordPointsRatio(20, 0)).toBeUndefined()
	expect(recordPointsRatio(20, null)).toBeUndefined()
})
