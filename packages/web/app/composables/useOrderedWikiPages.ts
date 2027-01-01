import { type MaybeRefOrGetter, toValue } from 'vue'

import { getOrderedWikiPages } from '~/utils/orderedWikiPages'

export function useOrderedWikiPages(folder: MaybeRefOrGetter<string>) {
	return useAsyncData(
		() => `ordered-wiki-pages-${toValue(folder)}`,
		async () => {
			const currentFolder = toValue(folder)
			const pages = await queryCollection('wiki')
				.select(
					'path',
					'stem',
					'title',
					'description',
					'navLabel',
					'navTagline',
					'navIcon',
					'navOrder',
				)
				.where('stem', 'LIKE', `${currentFolder}/%`)
				.all()
			return getOrderedWikiPages(pages, currentFolder)
		},
	)
}
