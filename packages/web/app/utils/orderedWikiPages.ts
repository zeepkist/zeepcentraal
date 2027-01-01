import { type TablerIconName, tablerIcons } from './icons'

export type WikiPageMetadata = {
	path: string
	stem: string
	title: string
	description: string
	navLabel?: string | null
	navTagline?: string | null
	navIcon?: string | null
	navOrder?: number | null
}

export type OrderedWikiPage = {
	path: string
	title: string
	description: string
	icon: TablerIconName
}

export type OrderedWikiPages = {
	pages: OrderedWikiPage[]
	complete: boolean
}

function isIconName(name: string): name is TablerIconName {
	return Object.hasOwn(tablerIcons, name)
}

export function getOrderedWikiPages(pages: WikiPageMetadata[], folder: string): OrderedWikiPages {
	const prefix = `${folder}/`
	const children = pages.filter((page) => {
		if (!page.stem.startsWith(prefix)) return false
		const segments = page.stem.slice(prefix.length).split('/')
		return (
			(segments.length === 1 && segments[0] !== 'index') ||
			(segments.length === 2 && !!segments[0] && segments[1] === 'index')
		)
	})
	const ordered = children.filter(
		(page): page is WikiPageMetadata & { navOrder: number; navIcon: string } =>
			typeof page.navOrder === 'number' &&
			Number.isFinite(page.navOrder) &&
			typeof page.navIcon === 'string' &&
			page.navIcon.length > 0,
	)

	const orderedPages = ordered
		.sort((a, b) => a.navOrder - b.navOrder || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
		.map((page) => {
			if (!isIconName(page.navIcon)) {
				throw new Error(`Unknown wiki navigation icon "${page.navIcon}" in ${page.path}`)
			}
			return {
				path: page.path,
				title: page.navLabel || page.title,
				description: page.navTagline || page.description,
				icon: page.navIcon,
			}
		})
	return {
		pages: orderedPages,
		complete: children.length > 0 && ordered.length === children.length,
	}
}

export function getWikiPageNavigation(result: OrderedWikiPages | null | undefined, path: string) {
	if (!result?.complete) return undefined
	const index = result.pages.findIndex((page) => page.path === path)
	if (index < 0) return undefined
	return {
		previous: result.pages[index - 1] ?? null,
		next: result.pages[index + 1] ?? null,
	}
}
