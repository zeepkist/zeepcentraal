/** Isolated fixture only. Exercise actual PostGraphile cursors and viewer lookup. */
import assert from 'node:assert/strict'

import { parsePostgraphileConfig } from '@zeepkist/core/config/postgraphile'
import { SQL } from 'bun'

import { elysiaGrafserv } from '../src/elysiaGrafserv'
import { prepareLiveQuery } from '../src/liveQueryOperation'
import { createPostGraphileHandler } from '../src/postgraphileOptions'

const databaseUrl = process.env.ZC_TEST_DATABASE_URL
assert.ok(databaseUrl, 'ZC_TEST_DATABASE_URL required')
const parsed = new URL(databaseUrl)
assert.equal(parsed.hostname, '127.0.0.1')
assert.equal(parsed.pathname, '/track_tournament_test')
const admin = new SQL(databaseUrl)
const reader = new URL(databaseUrl)
reader.username = 'zeepcentraal_graphql'
reader.password = ''
const handler = createPostGraphileHandler(
	parsePostgraphileConfig({
		NODE_ENV: 'production',
		POSTGRAPHILE_DATABASE_URL: reader.toString(),
		POSTGRAPHILE_LIVE_QUERIES: 'true',
	}),
)
let seeded = false
let liveSeeded = false
try {
	assert.equal(
		Number(
			(await admin`SELECT count(*) FROM public.track_tournament_overall_standing`)[0].count,
		),
		0,
		'Fixture requires empty cache',
	)
	await admin.unsafe(`INSERT INTO public."user"(id,steam_name) OVERRIDING SYSTEM VALUE SELECT 99000+i,'Overall player '||i FROM generate_series(1,51) i;
INSERT INTO public.track_tournament_overall_period(type,period_start,period_end,eligible_event_count,last_updated_at)
VALUES (0,'2026-01-01Z','2026-04-01Z',0,now()),(1,'2026-01-01Z','2027-01-01Z',0,now());
INSERT INTO public.track_tournament_overall_standing(type,id_user,total_points,events_played,rank,period_start)
SELECT 0,99000+i,CASE WHEN i<3 THEN 1000 ELSE 1000-i END,1,CASE WHEN i<3 THEN 1 ELSE i END,'2026-01-01Z' FROM generate_series(1,51) i`)
	seeded = true
	const schema = await handler.getSchema()
	assert.equal(schema.getMutationType(), undefined)
	const server = handler.createServ(elysiaGrafserv)
	const document = await Bun.file(
		new URL(
			'../../graphql/documents/web/queries/trackTournamentOverall.graphql',
			import.meta.url,
		),
	).text()
	const prepared = await prepareLiveQuery(schema, {
		query: document,
		operationName: 'ZC_SeasonLive',
	})
	assert.ok('query' in prepared, 'error' in prepared ? prepared.error : undefined)
	const liveDocument = prepared.query
	async function query(variables: Record<string, unknown>, live = false) {
		const response = await server.handleGraphQLRequest(
			new Request('http://localhost/', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					query: live ? liveDocument : document,
					operationName: live ? 'ZC_SeasonLive' : 'ZC_TrackTournamentOverall',
					variables: {
						start: '2026-01-01T00:00:00Z',
						type: 0,
						viewerId: 99051,
						includeViewer: true,
						...variables,
					},
				}),
			}),
		)
		assert.ok(response)
		const result = (await response.json()) as {
			errors?: unknown
			data: {
				period: {
					eligibleEventCount: number
					standings: {
						nodes: Array<{ userId: number; rank: number; user: { steamName: string } }>
						totalCount: number
						pageInfo: {
							startCursor: string
							endCursor: string
							hasNextPage: boolean
							hasPreviousPage: boolean
						}
					}
					viewer?: { nodes: { rank: number }[] }
				}
			}
		}
		assert.equal(result.errors, undefined, JSON.stringify(result.errors))
		const period = result.data.period
		return { period, standings: period.standings, viewer: period.viewer?.nodes[0] ?? null }
	}
	const first = await query({ first: 2 })
	assert.deepEqual(
		first.standings.nodes.map((row) => row.rank),
		[1, 1],
	)
	assert.equal(first.standings.totalCount, 51)
	assert.equal(first.viewer?.rank, 51)
	assert.equal(first.period.eligibleEventCount, 0)
	const next = await query({ first: 2, after: first.standings.pageInfo.endCursor })
	assert.deepEqual(
		next.standings.nodes.map((row) => row.rank),
		[3, 4],
	)
	const back = await query({ last: 2, before: next.standings.pageInfo.startCursor })
	assert.deepEqual(
		back.standings.nodes.map((row) => row.userId),
		[99001, 99002],
	)
	const last = await query({ last: 1 })
	assert.deepEqual(
		last.standings.nodes.map((row) => row.rank),
		[51],
	)
	assert.equal(last.standings.pageInfo.hasNextPage, false)
	await admin`UPDATE public."user" SET steam_name='Changed overall name' WHERE id=99001`
	assert.equal(
		(await query({ first: 1 })).standings.nodes[0]?.user.steamName,
		'Changed overall name',
	)
	assert.equal((await query({ first: 1, type: 1 })).standings.totalCount, 0)
	assert.equal((await query({ first: 1, viewerId: 0 })).viewer, null)

	await admin.unsafe(`INSERT INTO public.level(id,hash,xx_hash,publicly_visible,adventure) OVERRIDING SYSTEM VALUE VALUES (99001,repeat('a',32),repeat('b',32),true,true);
INSERT INTO public.record(id,id_user,id_level,time,game_version,mod_version) OVERRIDING SYSTEM VALUE VALUES (99001,99001,99001,10,'test','test'),(99002,99002,99001,11,'test','test');
INSERT INTO public.track_tournament(id,type,slug,id_level,start_at,end_at) OVERRIDING SYSTEM VALUE VALUES (99001,0,'2020-w53',99001,'2020-12-28Z','2021-01-04Z');
INSERT INTO public.track_tournament_result(id_tournament,id_user,id_record,time,rank,points) VALUES (99001,99001,99001,10,1,1000),(99001,99002,99002,11,2,960);`)
	liveSeeded = true
	const vars = { start: '2020-10-01T00:00:00Z', first: 1, viewerId: 99002 }
	assert.equal((await query(vars, true)).viewer?.rank, 2)
	await admin`UPDATE public.track_tournament_result SET rank=3-rank,points=1960-points,time=CASE WHEN id_user=99002 THEN 9 ELSE time END WHERE id_tournament=99001`
	const updated = await query(vars, true)
	assert.equal(updated.viewer?.rank, 1)
	assert.equal(updated.standings.nodes[0]?.userId, 99002)
	// Failed evidence is immutable. Roll it back after checking the GraphQL role.
	const rollback = new Error('rollback validation fixture')
	await assert.rejects(
		admin.begin(async (tx) => {
			await tx`INSERT INTO zc_private.record_validation(id_record,id_user,id_level,status,report,validator_version) VALUES (99002,99002,99001,'fail','{}','fixture')`
			await tx`SET LOCAL ROLE zeepcentraal_graphql`
			const visible =
				await tx`SELECT s.id_user FROM public.track_tournament_overall_period p CROSS JOIN LATERAL public.track_tournament_overall_period_live_standings(p) s WHERE p.type=0 AND p.period_start='2020-10-01Z'`
			assert.deepEqual(
				visible.map((row: { id_user: number }) => row.id_user),
				[99001],
			)
			throw rollback
		}),
		(error) => error === rollback,
	)
	await admin`DELETE FROM public.track_tournament_result WHERE id_record=99002`
	const reconciled = await query(vars, true)
	assert.equal(reconciled.viewer, null)
	await admin`UPDATE public.track_tournament SET finalized_at=end_at WHERE id=99001`
	assert.deepEqual((await query(vars, true)).standings, reconciled.standings)
	console.log(
		'Overall GraphQL: ties, cursors, viewer, metadata, names, separate types, live overtakes, eligibility, finalization and read-only schema passed',
	)
} finally {
	await handler.release()
	if (liveSeeded) {
		await admin`DELETE FROM public.track_tournament WHERE id=99001`
		await admin`DELETE FROM public.record WHERE id_level=99001`
		await admin`DELETE FROM public.level WHERE id=99001`
	}
	if (seeded)
		await admin`DELETE FROM public.track_tournament_overall_period WHERE period_start='2026-01-01Z' AND type IN (0,1)`
	if (seeded) await admin`DELETE FROM public."user" WHERE id BETWEEN 99001 AND 99051`
	await admin.close()
}
