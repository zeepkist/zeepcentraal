import { parse } from 'vue/compiler-sfc'

const templates = new Map()

function checkClasses(node, diagnostics) {
	for (const attribute of node?.props ?? []) {
		if (attribute.name !== 'class' || !attribute.value) continue
		const seen = new Set()
		for (const name of attribute.value.content.split(/\s+/)) {
			if (!name) continue
			if (seen.has(name)) {
				const { line, column } = attribute.loc.start
				diagnostics.push({
					line,
					column,
					severity: 2,
					ruleId: 'no-duplicate-classes',
					message: 'Duplicate class: ' + name,
				})
			}
			seen.add(name)
		}
	}
	for (const child of node?.children ?? []) checkClasses(child, diagnostics)
}

// Keep original offsets so Bun reports each diagnostic on its Vue source line.
export default [
	{
		files: ['packages/web/**/*.vue'],
		processor: {
			preprocess(source, filename) {
				const { descriptor, errors } = parse(source, { filename, pad: 'space' })
				if (errors.length) throw errors[0]
				const diagnostics = []
				checkClasses(descriptor.template?.ast, diagnostics)
				templates.set(filename, diagnostics)
				return [descriptor.script, descriptor.scriptSetup]
					.filter(Boolean)
					.map((block, i) => ({ text: block.content, filename: i + '.ts' }))
			},
			postprocess(messages, filename) {
				const diagnostics = templates.get(filename) ?? []
				templates.delete(filename)
				return [...diagnostics, ...messages.flat()]
			},
		},
	},
	{
		files: ['packages/web/**/*.vue/*.ts'],
		// Template references are invisible here. Bun check handles those through Vue's mapper.
		rules: {
			'prefer-const': 'off',
			'no-unused-vars': 'off',
			'@typescript-eslint/no-unused-vars': 'off',
			'@typescript-eslint/consistent-type-imports': 'off',
			'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
			'no-debugger': 'error',
			'no-unreachable': 'error',
			'no-dupe-keys': 'error',
			'no-cond-assign': 'error',
			'no-fallthrough': 'error',
			'no-unsafe-optional-chaining': 'error',
		},
	},
]
