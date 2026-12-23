import { expect, test } from 'bun:test'
import { resolve } from 'node:path'

function run(args: string[], input: string) {
	const result = Bun.spawnSync([process.execPath, ...args], {
		cwd: resolve(import.meta.dir, '..'),
		stdin: Buffer.from(input),
	})
	return { status: result.exitCode, output: result.stdout.toString() + result.stderr.toString() }
}

test('Bun formats TypeScript with tabs, single quotes and no optional semicolons', () => {
	const result = run(['fmt', '--stdin-filepath', 'sample.ts'], 'function f(){return "ok";}')
	expect(result.status).toBe(0)
	expect(result.output).toContain("\treturn 'ok'\n")
})

test('Bun reports unsorted interface properties', () => {
	const result = run(
		['lint', '--no-script', '--stdin', '--stdin-filename', 'sample.ts'],
		'export interface Sample { z: number; a: string }',
	)
	expect(result.status).toBe(1)
	expect(result.output).toContain('source/sorted-interface-members')
})

test('Vue lint checks static classes and TypeScript while allowing template references', () => {
	const args = [
		'run',
		'lint:vue:files',
		'--stdin',
		'--stdin-filename',
		'packages/web/app/Sample.vue',
	]
	const component =
		'<template><div class="a b">{{ label }}</div></template>\n<script setup lang="ts">let label: string = "ok"</script>'
	expect(run(args, component).status).toBe(0)
	const result = run(
		args,
		component.replace('a b', 'a a').replace('</script>', '; debugger</script>'),
	)
	expect(result.status).toBe(1)
	expect(result.output).toContain('no-duplicate-classes')
	expect(result.output).toContain('no-debugger')
})
