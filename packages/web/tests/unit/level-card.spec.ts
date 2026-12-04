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
	it('uses shared Super League interaction treatment', () => {
		for (const source of [card, zslCard]) {
			expect(source).toMatch(/bg-(?:gradient|linear)-to-br from-card to-primary\/5/)
			expect(source).toContain('hover:border-primary/50')
			expect(source).toContain('motion-safe:hover:-translate-y-1')
			expect(source).toContain('motion-safe:group-hover:scale-105')
			expect(source).toContain('focus-visible:outline-primary')
		}
		expect(zslGrid).toContain('<ZslCard')
	})

	it('renders optional dashboard PB and fastest-time data without requests', () => {
		expect(card).toContain('level.personalBestCount')
		expect(card).toContain('props.level.worldRecordTime ?? props.level.medals?.author')
		expect(card).toContain('worldRecordLabel')
		expect(card).toContain('authorTimeLabel')
		expect(card).not.toContain('useQuery(')
		expect(card).not.toContain('useFetch(')
		expect(grid).toContain(':personal-bests-label="personalBestsLabel"')
	})

	it('renders fixed Points, Records, PBs, and Rating metrics', () => {
		expect(stats).toContain('grid-cols-4')
		expect(card.match(/<LevelCardStats/g)).toHaveLength(2)
		expect(card).toContain(
			'props.showcase ? [points, personalBests, records, rating] : [points, records, personalBests, rating]',
		)
		expect(card).toContain('formatMetric(props.level.points)')
		expect(card).toContain('isLevelRatingAvailable(props.level.rating, props.level.voteCount)')
		expect(grid).toContain(':rating-label="ratingLabel"')
		expect(grid).toContain(':unavailable-label="unavailableLabel"')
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
		expect(adventure).toContain('personalBestCount: level.personalBestGlobals.totalCount')
		expect(adventure).toContain('voteCount: level.votes.totalCount')
	})

	it('supplies rating and unavailable labels from every LevelGrid context', () => {
		const contexts = [
			'../../app/pages/index.vue',
			'../../app/pages/levels.vue',
			'../../app/pages/workshop/[workshopId].vue',
			'../../app/pages/user/[steamid].vue',
		].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
		for (const context of contexts) {
			expect(context).toContain("t('levels.card.rating')")
			expect(context).toContain("t('levels.card.unavailable')")
		}
	})
})
