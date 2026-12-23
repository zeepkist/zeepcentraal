// Keep the source assists that Bun's native rules do not cover.
export default {
	meta: { name: 'source' },
	rules: {
		'sorted-interface-members': {
			meta: { type: 'layout', schema: [] },
			create(context) {
				return {
					TSInterfaceBody(node) {
						let previous
						for (const member of node.body) {
							const name =
								member.type === 'TSPropertySignature' && !member.computed
									? (member.key.name ?? member.key.value)
									: undefined
							if (
								previous &&
								typeof name === 'string' &&
								previous.localeCompare(name, 'en', { numeric: true }) > 0
							) {
								context.report({
									node: member,
									message: `Move ${name} before ${previous}.`,
								})
							}
							previous = typeof name === 'string' ? name : undefined
						}
					},
				}
			},
		},
	},
}
