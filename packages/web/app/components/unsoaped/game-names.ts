import names from '../../../shared/unsoaped/game-names.json'

// Lists follow BlockList.blocks and MaterialManager.holderList in Zeepkist v18.18.
export function gameName(kind: 'block' | 'paint', id: number): string {
	const label = kind === 'block' ? 'Block' : 'Paint'
	const name = (kind === 'block' ? names.blocks : names.paints)[id]
	return name ? `${name} (${label} #${id})` : `${label} #${id}`
}

export function splitGameName(label: string): { name: string; ids: string } {
	const ids = [...label.matchAll(/\((?:Block|Paint) #\d+\)/g)].map((match) =>
		match[0].slice(1, -1),
	)
	return { name: label.replace(/\s*\((?:Block|Paint) #\d+\)/g, ''), ids: ids.join(' + ') }
}
