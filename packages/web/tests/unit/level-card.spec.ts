import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { createLevelRatingFormatter, isLevelRatingAvailable } from '../../app/utils/levelRating'

const card = readFileSync(
	new URL('../../app/components/level/LevelCard.vue', import.meta.url),
	'utf8',
)
const grid = readFileSync(
	new URL('../../app/components/level/LevelGrid.vue', import.meta.url),
	'utf8',
)
const stats = readFileSync(
	new URL('../../app/components/level/LevelCardStats.vue', import.meta.url),
	'utf8',
)
const zslCard = readFileSync(
	new URL('../../app/components/zsl/ZslCard.vue', import.meta.url),
	'utf8',
)
const zslGrid = readFileSync(
	new URL('../../app/components/zsl/ZslLevelGrid.vue', import.meta.url),
	'utf8',
)
const adventureQuery = readFileSync(
	new URL('../../../graphql/documents/web/queries/adventure.graphql', import.meta.url),
	'utf8',
)
const adventure = readFileSync(
	new URL('../../app/composables/useAdventure.ts', import.meta.url),
	'utf8',
)

describe('level card presentation', () => {
	it('renders one redesigned level card and keeps the Super League event card', () => {
		const frame = readFileSync(
			new URL('../../app/components/level/LevelCardFrame.vue', import.meta.url),
			'utf8',
		)
		const skeleton = readFileSync(
			new URL('../../app/components/level/LevelCardSkeleton.vue', import.meta.url),
			'utf8',
		)
		expect(frame).toContain('aspect-[2.15]')
		expect(card).toContain('<LevelCardFrame')
		expect(skeleton).toContain('<LevelCardFrame')
		expect(card).toContain('stretched-card-link')
		const styles = readFileSync(
			new URL('../../app/assets/css/tailwind.css', import.meta.url),
			'utf8',
		)
		const link = styles.match(/@utility stretched-card-link\s*\{([^}]+)\}/)?.[1]
		expect(link).toContain('after:absolute after:inset-0')
		expect(link).toContain('focus-visible:after:outline-primary')
		expect(card).not.toContain('showcase?:')
		expect(grid).not.toContain('showcase?:')
		expect(zslCard).toContain('motion-safe:hover:-translate-y-1')
		expect(zslGrid).toContain('<ZslCard')
	})

	it('renders optional dashboard PB and fastest-time data without requests', () => {
		expect(card).toContain('level.personalBestCount')
		expect(card).toContain('props.level.worldRecordTime ?? props.level.medals?.author')
		expect(card).toContain('levels.card.worldRecord')
		expect(card).toContain('levels.card.authorTime')
		expect(card).not.toContain('useQuery(')
		expect(card).not.toContain('useFetch(')
	})

	it('renders one row of Points, PBs, Records, and Rating', () => {
		expect(stats).toContain('grid-cols-4')
		expect(card.match(/<LevelCardStats/g)).toHaveLength(1)
		expect(card).toMatch(
			/common\.points[\s\S]*levels\.card\.personalBests[\s\S]*common\.records[\s\S]*levels\.card\.rating/,
		)
		expect(card).toContain('formatNumber(props.level.points)')
		expect(card).toContain('isLevelRatingAvailable(props.level.rating, props.level.voteCount)')
		expect(card).toContain("t('levels.card.unavailable')")
	})

	it('formats ratings as localized whole percentages', () => {
		const formatter = createLevelRatingFormatter('en-GB')
		expect(formatter.format(0)).toBe('0%')
		expect(formatter.format(0.874)).toBe('87%')
		expect(formatter.format(1)).toBe('100%')
		expect(card).toContain('createLevelRatingFormatter(locale.value)')
	})

	it('shows ratings only when a level has at least five votes', () => {
		expect(isLevelRatingAvailable(0.5, 0)).toBe(false)
		expect(isLevelRatingAvailable(0.5, 4)).toBe(false)
		expect(isLevelRatingAvailable(0.5, 5)).toBe(true)
		expect(isLevelRatingAvailable(0.874, 10)).toBe(true)
		expect(isLevelRatingAvailable(null, 10)).toBe(false)
		expect(isLevelRatingAvailable(0.5, undefined)).toBe(false)
	})

	it('loads PB counts for Adventure level cards', () => {
		expect(adventureQuery).toContain('personalBestGlobals(first: 0)')
		expect(adventureQuery).toContain('votes(first: 0)')
		expect(adventure).toContain('mapLevelSummary(entry.level)')
	})
})
