import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Nitro logs failed dependency links without failing the build. Resolving imports
// here would also search the workspace, which is absent from the runtime image.
export async function verifyServerDependencies(server: string) {
	const manifest = JSON.parse(await readFile(join(server, 'package.json'), 'utf8'))
	const missing = Object.keys(manifest.dependencies).filter(
		(name) => !existsSync(join(server, 'node_modules', name, 'package.json')),
	)
	if (missing.length) {
		throw new Error(
			`Missing Nitro server dependencies in ${server}: ${missing.join(', ')}. Check build permissions for symlinks or Windows junctions.`,
		)
	}
}
