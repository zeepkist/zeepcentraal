import { describe, expect, test } from 'bun:test'

import { parse } from 'postgraphile/graphql'

import {
	createQueryCostEvaluator,
	estimateQueryCost,
	evaluateQueryCost,
} from './createQueryCostMiddleware'

describe('evaluateQueryCost', () => {
	test('costs mixed introspection across aliases, fragments, and subscription wrappers', async () => {
		const application =
			'levels(first: 1000) { nodes { records(first: 1000) { nodes { id } } } }'
		for (const query of [
			`{ info: __schema { queryType { name } } ${application} }`,
			`query { ...F } fragment F on Query { __type(name: "Query") { name } ${application} }`,
			`subscription { query { __schema { queryType { name } } ${application} } }`,
			`{ ${application} __schema { queryType { name } } }`,
		]) {
			expect((await evaluateQueryCost({ query }, 10)).kind).toBe('rejected')
		}
	})

	test('keeps pure introspection and selected operation classification isolated', async () => {
		const evaluate = createQueryCostEvaluator({ maxCost: 1 })
		const query =
			'query Schema { ...F } fragment F on Query { ... on Query { alias: __schema { queryType { name } } __typename } } query Data { levels { nodes { id } } }'
		expect((await evaluate({ query, operationName: 'Schema' })).kind).toBe('introspection')
		expect((await evaluate({ query, operationName: 'Data' })).kind).toBe('rejected')
		expect((await evaluate({ query })).kind).toBe('rejected')
		expect((await evaluateQueryCost({ query: '{ __typename }' })).kind).toBe('accepted')
	})
	test('bounds repeated fragment DAGs before introspection scanning and costing', async () => {
		const query = `query { ...F0 } ${Array.from(
			{ length: 40 },
			(_, index) => `fragment F${index} on Query { ...F${index + 1} ...F${index + 1} }`,
		).join(' ')} fragment F40 on Query { __typename }`
		expect(estimateQueryCost(parse(query))).toBe(Number.POSITIVE_INFINITY)
		expect((await evaluateQueryCost({ query })).kind).toBe('rejected')
	})

	test('bounds deep documents and tolerates cycles for downstream validation', async () => {
		const query = `{ ${'level { '.repeat(200)} id ${'}'.repeat(200)} }`
		expect((await evaluateQueryCost({ query })).kind).toBe('rejected')
		expect(
			(await evaluateQueryCost({ query: 'query { ...F } fragment F on Query { ...F id }' }))
				.kind,
		).toBe('accepted')
	})

	test('preserves ordinary shared fragment costs at different depths', () => {
		const shared = parse('query { ...F level { ...F } } fragment F on Query { id }')
		expect(estimateQueryCost(shared)).toBe(estimateQueryCost(parse('{ id level { id } }')))
	})
	test('accepts cheap query and returns query cost', async () => {
		const result = await evaluateQueryCost({ query: '{ level { id } }' }, 5000, 100)

		expect(result.kind).toBe('accepted')
		expect(result.cost).toBeDefined()
	})

	test('rejects expensive query with transport-neutral error details', async () => {
		const result = await evaluateQueryCost(
			{
				query: '{ levels(first: 1000) { nodes { records(first: 1000) { nodes { id } } } } }',
			},
			10,
			100,
		)

		expect(result).toEqual({
			kind: 'rejected',
			reason: 'cost',
			cost: expect.any(Number),
			message: 'Query Cost Exceeded',
			details: expect.stringContaining('Estimated cost:'),
		})
	})

	test('skips introspection query', async () => {
		const result = await evaluateQueryCost(
			{ query: '{ __schema { queryType { name } } }' },
			1,
			100,
		)

		expect(result).toEqual({ kind: 'introspection' })
	})

	test('returns transport-neutral rejection for invalid GraphQL syntax', async () => {
		const result = await evaluateQueryCost({ query: '{' }, 5000, 100)

		expect(result).toEqual({
			kind: 'rejected',
			reason: 'syntax',
			message: 'Invalid GraphQL Syntax',
			details: expect.any(String),
		})
	})

	test('charges non-zero cost for totalCount collections requested with first zero', async () => {
		const result = await evaluateQueryCost(
			{
				query: `
					query Metrics {
						records(first: 0) { totalCount }
						votes(first: 0) { totalCount }
					}
				`,
				operationName: 'Metrics',
			},
			5000,
			100,
		)

		expect(result.kind).toBe('accepted')
		expect(result.cost).toBeGreaterThan(2)
	})

	test('detects introspection nested through fields and fragments', async () => {
		const result = await evaluateQueryCost(
			{
				query: `
					subscription SchemaLive { query { ...SchemaFields } }
					fragment SchemaFields on Query { __schema { queryType { name } } }
				`,
				operationName: 'SchemaLive',
			},
			5000,
			100,
		)

		expect(result).toEqual({ kind: 'introspection' })
	})

	test('caches repeated query cost evaluations', async () => {
		let misses = 0
		const evaluate = createQueryCostEvaluator({
			maxCost: 5000,
			defaultCollectionSize: 100,
			onCacheMiss: () => {
				misses++
			},
		})

		await evaluate({ query: '{ level { id } }' })
		await evaluate({ query: '{ level { id } }' })

		expect(misses).toBe(1)
	})

	test('query cost cache key respects operationName', async () => {
		let misses = 0
		const evaluate = createQueryCostEvaluator({
			maxCost: 5000,
			defaultCollectionSize: 100,
			onCacheMiss: () => {
				misses++
			},
		})
		const query = `
			query FirstOperation { level { id } }
			query SecondOperation { levels(first: 1) { nodes { id } } }
		`

		await evaluate({ query, operationName: 'FirstOperation' })
		await evaluate({ query, operationName: 'SecondOperation' })
		await evaluate({ query, operationName: 'FirstOperation' })

		expect(misses).toBe(2)
	})

	test('evicts least-recent query cost entries at configured limit', async () => {
		let misses = 0
		const evaluate = createQueryCostEvaluator({
			cacheSize: 1,
			onCacheMiss: () => {
				misses++
			},
		})

		await evaluate({ query: '{ level { id } }' })
		await evaluate({ query: '{ version { id } }' })
		await evaluate({ query: '{ level { id } }' })

		expect(misses).toBe(3)
	})

	test('rejects oversized UTF-8 query before parsing or caching', async () => {
		let misses = 0
		const evaluate = createQueryCostEvaluator({
			maxQueryBytes: 8,
			onCacheMiss: () => {
				misses++
			},
		})

		expect(await evaluate({ query: '# éééé' })).toEqual({
			kind: 'rejected',
			reason: 'size',
			message: 'GraphQL query is too large',
			details: 'Query exceeds 8 byte limit',
		})
		expect(misses).toBe(0)
	})
})
