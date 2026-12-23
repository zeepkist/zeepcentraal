import { resolve } from 'node:path'

const result = await Bun.build({
	entrypoints: [resolve(import.meta.dir, '../runtime/telemetryBootstrap.ts')],
	outdir: resolve(import.meta.dir, '../.output/server'),
	naming: 'telemetry.mjs',
	external: ['./index.mjs'],
	target: 'bun',
	format: 'esm',
	minify: true,
})

for (const log of result.logs) console.error(log)
if (!result.success) process.exit(1)

const server = resolve(import.meta.dir, '../.output/server')
const executable = await Bun.build({
	entrypoints: [resolve(server, 'telemetry.mjs')],
	target: 'bun',
	// Nitro ships traced dependencies, including native modules, beside the executable.
	packages: 'external',
	compile: {
		aot: true,
		aotAllowCodeFromDisk: true,
		outfile: resolve(server, 'zeepcentraal-web'),
	},
	plugins: [
		{
			name: 'nitro-public-assets',
			setup(build) {
				build.onLoad({ filter: /[\\/]index\.mjs$/ }, async ({ path }) => {
					if (path !== resolve(server, 'index.mjs')) return
					// Nitro resolves ../public from its entry URL. AOT uses a virtual filesystem.
					const source = await Bun.file(path).text()
					if (!source.includes('import.meta.url'))
						throw new Error('Unexpected Nitro entry URL')
					return {
						loader: 'js',
						contents: source.replaceAll(
							'import.meta.url',
							'Bun.pathToFileURL(process.execPath).href',
						),
					}
				})
			},
		},
	],
})
for (const log of executable.logs) if (log.level === 'error') console.error(log)
if (!executable.success) process.exit(1)
