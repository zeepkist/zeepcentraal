import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { formatMetric } from '../../app/components/unsoaped/format'
import { presentUnsoaped } from '../../app/components/unsoaped/story-content'
import { publicStoryPath, storyChapters } from '../../app/components/unsoaped/story-schema'
import fixture from '../../shared/unsoaped/fixture.json'
import jsonSchema from '../../shared/unsoaped/fixture.schema.json'
import { fixtureSchema } from '../../shared/unsoaped/schema'

const { community, player } = presentUnsoaped(fixtureSchema.parse(fixture))

describe('Unsoaped fixture', () => {
	it('matches the generated JSON Schema', () => {
		expect(z.toJSONSchema(fixtureSchema)).toEqual(jsonSchema)
		expect(fixtureSchema.safeParse({ ...fixture, extra: true }).success).toBe(false)
		expect(
			fixtureSchema.safeParse({
				...fixture,
				community: { ...fixture.community, values: { concept: ['Translated title'] } },
			}).success,
		).toBe(false)
	})

	it.each([
		['community', community, 84],
		['player', player, 94],
	] as const)('maps each %s concept to one unique anchor', (_scope, document, count) => {
		const chapters = storyChapters(document)
		const blocks = chapters.flatMap((chapter) => chapter.blocks)
		expect(blocks.map((block) => block.concept)).toEqual(
			Array.from({ length: count }, (_, index) => index + 1),
		)
		const anchors = chapters.flatMap((chapter) => [
			chapter.id,
			`${chapter.id}-heading`,
			...chapter.blocks.map((block) => block.id),
		])
		expect(new Set(anchors).size).toBe(anchors.length)
	})

	it('omits creator content for a player without publications', () => {
		const chapters = storyChapters({
			...player,
			player: { ...player.player, eligiblePublications: 0 },
		})
		expect(chapters.some((chapter) => chapter.creatorOnly)).toBe(false)
		expect(
			chapters.flatMap((chapter) => chapter.blocks).map((block) => block.concept),
		).not.toContain(86)
		expect(
			chapters.flatMap((chapter) => chapter.blocks).map((block) => block.concept),
		).not.toContain(90)
	})

	it('preserves zeroes, millisecond precision and shared places', () => {
		expect(formatMetric({ label: 'Braking', unit: 'seconds', value: 0 })).toBe('0 s')
		expect(formatMetric({ label: 'Run time', unit: 'milliseconds', value: 31482 })).toBe(
			'31.482 s',
		)
		const awards = community.chapters
			.flatMap((chapter) => chapter.blocks)
			.filter((block) => block.type === 'award')
		expect(awards).toHaveLength(38)
		expect(
			awards.find((award) => award.concept === 75)?.ranking.map((row) => row.place),
		).toEqual([1, 1])
		expect(publicStoryPath(player)).toBe(`/unsoaped/${player.player.steamId}`)
	})
})
