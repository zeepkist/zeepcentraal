import type { CursorPage } from '~/types/app'

type PageInfo = {
	startCursor?: unknown
	endCursor?: unknown
	hasNextPage: boolean
	hasPreviousPage: boolean
}

export function normalizeCursorPage(info?: PageInfo | null): CursorPage {
	if (!info) return { hasNextPage: false, hasPreviousPage: false }
	return {
		startCursor: String(info.startCursor ?? '') || null,
		endCursor: String(info.endCursor ?? '') || null,
		hasNextPage: info.hasNextPage,
		hasPreviousPage: info.hasPreviousPage,
	}
}
