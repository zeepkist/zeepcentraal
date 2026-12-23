import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { verifyServerDependencies } from '../../scripts/verifyServerDependencies'

test('Nitro output must provide its own scoped and unscoped dependencies', async () => {
	const root = await mkdtemp(join(tmpdir(), 'nitro-dependencies-'))
	const server = join(root, 'server')
	const dependencies = { devalue: '6.0.3', '@opentelemetry/api-logs': '0.223.2' }
	try {
		await mkdir(server)
		await writeFile(join(server, 'package.json'), JSON.stringify({ dependencies }))
		for (const base of [root, server]) {
			for (const name of Object.keys(dependencies)) {
				const dir = join(base, 'node_modules', name)
				await mkdir(dir, { recursive: true })
				await writeFile(join(dir, 'package.json'), JSON.stringify({ name }))
			}
			if (base === root) {
				await expect(verifyServerDependencies(server)).rejects.toThrow(
					'devalue, @opentelemetry/api-logs',
				)
			}
		}
		await expect(verifyServerDependencies(server)).resolves.toBeUndefined()
	} finally {
		await rm(root, { recursive: true, force: true })
	}
})
