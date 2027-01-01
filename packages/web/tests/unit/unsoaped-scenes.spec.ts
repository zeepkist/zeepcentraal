import { describe, expect, it } from 'vitest'

import { storyScenes } from '../../app/components/unsoaped/story-scenes'
import { storyChapters } from '../../app/components/unsoaped/story-schema'
import { unsoapedFixture } from '../unsoaped/fixture'

describe('Unsoaped scenes', () => {
	for (const story of [unsoapedFixture.community, unsoapedFixture.player]) {
		it(`keeps ${story.story} results and repeats only award standings and winning margins`, () => {
			for (const chapter of storyChapters(story)) {
				const scenes = storyScenes(story.story, chapter)
				const blocks = scenes.flatMap((scene) => scene.blocks)
				const promoted = scenes.flatMap((scene) =>
					Array.from(scene.highlight?.promoted ?? []),
				)
				const visible = blocks.flatMap((b) => ('metrics' in b ? (b.metrics ?? []) : []))
				const contextual = chapter.blocks.flatMap((b) =>
					b.type === 'stats' &&
					(b.awardGroup || b.id === 'your-finest-competitive-moment')
						? b.metrics
						: [],
				)
				for (const metric of promoted)
					expect(visible.includes(metric)).toBe(contextual.includes(metric))
				for (const block of chapter.blocks) {
					const matches = blocks.filter((b) => b.id === block.id)
					if (matches.length === 0 && block.type === 'stats') {
						for (const metric of block.metrics) {
							expect(
								promoted.includes(metric) ||
									visible.some(
										(m) => m.label === metric.label && m.value === metric.value,
									) ||
									blocks.some(
										(b) =>
											b.type === 'chart' &&
											b.points.some(
												(p) =>
													p.label + ' medals' === metric.label &&
													p.value === metric.value,
											),
									),
							).toBe(true)
						}
					} else expect(matches).toHaveLength(1)
				}
				expect(blocks.filter((b) => b.awardGroup).map((b) => b.id)).toEqual(
					chapter.blocks.filter((b) => b.awardGroup).map((b) => b.id),
				)
			}
		})
	}
	it('keeps the highlighted percentile on every tied player award', () => {
		const chapter = unsoapedFixture.player.chapters[0]!
		const blocks = ['The Lumberjack', 'Another award'].map((title, index) => ({
			...chapter.blocks[0]!,
			id: `award-${index}`,
			title,
			type: 'stats' as const,
			awardGroup: 'surfaces',
			metrics: [
				{ label: 'Distance', unit: 'km' as const, value: 100 },
				{ label: 'Top percentile', unit: 'percent' as const, value: 0.05 },
			],
		}))
		const [scene] = storyScenes('player', { ...chapter, blocks })
		expect(scene?.highlight?.value).toBe('Top 0.05%')
		expect(scene?.blocks).toEqual(blocks)
	})
	it('highlights straight driving and keeps both steering directions together', () => {
		const chapter = structuredClone(
			unsoapedFixture.community.chapters.find((c) => c.id === 'telemetry')!,
		)
		// Older snapshots only include left and right.
		const source = chapter.blocks.find((b) => b.id === 'left-or-right')
		if (source?.type !== 'stats') throw new Error('Missing steering stats')
		const straight = { label: 'Driving straight', unit: 'hours', value: 120 } as const
		source.metrics.push(straight)
		const scene = storyScenes('community', chapter).find((s) => s.key === 'left-or-right')!
		expect(scene.line).toBe('How long did we spend not steering?')
		expect(scene.highlight?.promoted.has(straight)).toBe(true)
		expect(scene.highlight?.label).toContain('driving straight')
		const steering = scene.blocks.find((b) => b.id === 'left-or-right')
		expect(steering?.type === 'stats' && steering.metrics.map((m) => m.label)).toEqual([
			'Steering left',
			'Steering right',
		])
	})
	it('keeps repeated concepts together and skips empty scenes', () => {
		const chapter = unsoapedFixture.community.chapters.find((c) => c.id === 'racing')!
		const blocks = chapter.blocks.filter((b) => b.concept === 8)
		const scenes = storyScenes('community', { ...chapter, blocks })
		expect(scenes).toHaveLength(1)
		expect(scenes[0]?.blocks).toEqual(blocks)
	})
	it('uses singular copy, preserves zero and retains unfamiliar concepts', () => {
		const chapter = unsoapedFixture.community.chapters.find((c) => c.id === 'racing')!
		const first = chapter.blocks[0]!
		for (const value of [0, 1, 2]) {
			const block = {
				...first,
				type: 'stats' as const,
				metrics: [{ label: 'Active players', unit: 'count' as const, value }],
			}
			const scenes = storyScenes('community', {
				...chapter,
				blocks: [block, { ...block, id: 'future', concept: 93 }],
			})
			expect(scenes[0]?.highlight?.label).toBe(
				[undefined, 'racer took the start.', 'racers took the start.'][value],
			)
			expect(scenes.flatMap((s) => s.blocks).map((b) => b.id)).toEqual(
				value ? ['future'] : [block.id, 'future'],
			)
		}
	})
})
