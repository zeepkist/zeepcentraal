import { once } from 'node:events'
import { fileURLToPath } from 'node:url'

import { verifyServerDependencies } from './verifyServerDependencies'

const env = { ...process.env }
const fixtures = env.NUXT_PRERENDER_FIXTURES === 'true'
const fixture = fixtures
	? Bun.spawn([process.execPath, '--no-env-file', 'tests/upgrade/server.ts'], {
			env: { ...env, WEB_TEST_UPSTREAM_PORT: '4198', WEB_TEST_BUILD_FIXTURE: 'true' },
			stdout: 'pipe',
			stderr: 'inherit',
		})
	: undefined

try {
	if (fixture) {
		const reader = fixture.stdout.getReader()
		const { value } = await Promise.race([
			reader.read(),
			once(AbortSignal.timeout(10_000), 'abort').then(() => {
				throw new Error('Build fixture did not start')
			}),
		])
		if (!value) throw new Error('Build fixture exited before startup')
		const url = new URL(new TextDecoder().decode(value).trim())
		env.NUXT_PUBLIC_BACKEND_URL = url.origin
		env.NUXT_PUBLIC_GRAPHQL_HTTP_URL = new URL('/graphql', url).href
		env.NUXT_PUBLIC_GRAPHQL_WS_URL = new URL('/graphql', url.href.replace('http:', 'ws:')).href
		env.NUXT_PUBLIC_MODIO_API_ENDPOINT = new URL('/modio/', url).href
	}
	const nuxt = fileURLToPath(new URL('../bin/nuxt.mjs', import.meta.resolve('nuxt')))
	const args = fixtures ? ['--preload', './tests/upgrade/fetch.ts'] : []
	const build = Bun.spawn([process.execPath, ...args, '--bun', nuxt, 'build'], {
		env,
		stdout: 'inherit',
		stderr: 'inherit',
		stdin: 'inherit',
	})
	process.exitCode = await build.exited
	if (process.exitCode === 0) await verifyServerDependencies('.output/server')
} finally {
	fixture?.kill()
	await fixture?.exited
}
