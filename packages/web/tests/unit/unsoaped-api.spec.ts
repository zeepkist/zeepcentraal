import { describe, expect, it, vi } from 'vitest'

import handler from '../../server/api/unsoaped.get'

const graphql = vi.hoisted(() => vi.fn())
vi.mock('../../server/utils/graphql', () => ({ fetchGraphql: graphql }))
vi.mock('nuxt/server', () => ({
	defineEventHandler: (handler: unknown) => handler,
	createError: (error: object) => error,
	getQuery: () => ({}),
}))

function request(unsoapedRecap: unknown) {
	graphql.mockResolvedValueOnce({ unsoapedRecap })
	return handler({} as never)
}

describe('Unsoaped API', () => {
	const recap = { year: 2026, stats: { v: 1, d: { 1: [1] } } }
	it('accepts JSON text and objects', async () => {
		await expect(request(recap)).resolves.toMatchObject(recap)
		await expect(request(JSON.stringify(recap))).resolves.toMatchObject(recap)
	})
	it('returns 404 for absent editions and players', async () => {
		await expect(request(null)).rejects.toMatchObject({ status: 404 })
		await expect(request({ year: 2026, stats: null })).rejects.toMatchObject({ status: 404 })
	})
	it('returns 502 for malformed JSON and incompatible documents', async () => {
		await expect(request('{')).rejects.toMatchObject({ status: 502 })
		await expect(request({ year: 2026, stats: { v: 2, d: {} } })).rejects.toMatchObject({
			status: 502,
		})
	})
})
