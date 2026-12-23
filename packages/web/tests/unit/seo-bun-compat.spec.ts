import { readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { describe, expect, test } from 'vitest'

const webRoot = fileURLToPath(new URL('../..', import.meta.url))
const seoEntry = Bun.resolveSync('@nuxtjs/seo', webRoot)
const imageEntry = Bun.resolveSync('nuxt-og-image', webRoot)
const aiEntry = Bun.resolveSync('nuxt-ai-ready', dirname(seoEntry))
const devtoolsEntry = Bun.resolveSync('nuxtseo-devtools-host', webRoot)
const sharedKit = (entry: string) => Bun.resolveSync('nuxtseo-shared/kit', dirname(entry))
const seoSharedKit = sharedKit(seoEntry)
const entries = [
	['nuxt-og-image', imageEntry, pathToFileURL(sharedKit(imageEntry))],
	['nuxt-ai-ready', aiEntry, pathToFileURL(sharedKit(aiEntry))],
	['nuxtseo-devtools-host', devtoolsEntry, pathToFileURL(sharedKit(devtoolsEntry))],
	['nuxtseo-shared', seoSharedKit, pathToFileURL(seoSharedKit)],
] as const

describe('Bun SEO package metadata compatibility', () => {
	for (const [name, entry, resolver] of entries) {
		test(`resolves ${name} metadata without Node findPackageJSON`, async () => {
			const url = entry.startsWith('file:') ? new URL(entry) : pathToFileURL(entry)
			const { findPackageJSON } = await import(resolver.href)
			const manifest = findPackageJSON('./', url)
			expect(JSON.parse(readFileSync(manifest, 'utf8')).name).toBe(name)
			const absoluteManifest = new URL('../package.json', url)
			expect(findPackageJSON(absoluteManifest)).toBe(manifest)
			const nuxtManifest = findPackageJSON(
				'nuxt',
				new URL('../../package.json', import.meta.url),
			)
			expect(JSON.parse(readFileSync(nuxtManifest, 'utf8')).name).toBe('nuxt')
			expect(() => findPackageJSON('missing-seo-fixture-package', url)).toThrow()
		})
	}
})
