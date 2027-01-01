import type { Zc_AdventureStandingFragment } from '@zeepkist/graphql/generated'

import { formatTime } from './recordTime'

export type AdventureStanding = Zc_AdventureStandingFragment & { pinned?: boolean }

export function pinAdventureViewer(
	entries: Zc_AdventureStandingFragment[],
	viewer?: Zc_AdventureStandingFragment | null,
): AdventureStanding[] {
	return viewer && !entries.some((entry) => entry.userId === viewer.userId)
		? [...entries, { ...viewer, pinned: true }]
		: entries
}

export function adventureRecordMilliseconds(seconds: number): number {
	// Restore PostgreSQL real precision before applying the leaderboard's rounding.
	return Math.floor(Math.fround(seconds) * 1000 + 0.5)
}

export function formatAdventureTime(milliseconds: unknown): string {
	return formatTime(Math.max(0, Number(milliseconds ?? 0)) / 1000, { clock: 'padded' })
}
