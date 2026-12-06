<script setup lang="ts">
import { formatMetric } from '#shared/unsoaped/format'
import type { UnsoapedBlock } from '#shared/unsoaped/schema'

const props = defineProps<{ block: UnsoapedBlock; year: number; path: string }>()
const metrics = computed(() => {
	const block = props.block
	if (block.type === 'preview') return []
	if (block.type === 'ranking' || block.type === 'award') {
		return block.ranking.slice(0, 3).map(({ name, result }) => ({ ...result, label: `${name} · ${result.label}` }))
	}
	if (block.type === 'chart') {
		return block.metrics ?? block.points.slice(0, 6).map((point) => ({ ...point, unit: block.unit }))
	}
	return block.metrics
})
</script>

<template>
	<article :id="block.id" class="story-block" tabindex="-1" :class="`block-${block.type}`" :data-concept="block.concept">
		<h3>{{ block.title }}</h3>
		<p v-if="block.description" class="block-description">{{ block.description }}</p>
		<UnsoapedChart v-if="block.type === 'chart'" :chart="block" />
		<UnsoapedPreview v-else-if="block.type === 'preview'" :preview="block" />
		<template v-else-if="block.type === 'award' || block.type === 'ranking'">
			<div v-if="block.type === 'award'" class="award-winner">
				<span class="award-star" aria-hidden="true">✦</span>
				<div v-for="winner in block.ranking.filter(({ place }) => place === 1)" :key="winner.name">
					<strong>{{ winner.name }}</strong>
					<span>{{ formatMetric(winner.result) }} · {{ winner.result.label }}</span>
				</div>
			</div>
			<UnsoapedMetrics v-if="block.type === 'ranking' && block.metrics" :metrics="block.metrics" />
			<details class="ranking-detail">
				<summary>{{ block.type === 'award' ? 'Award criteria and rankings' : 'View rankings' }}</summary>
				<p v-if="block.type === 'award'">{{ block.criteria }}</p>
				<ul>
					<li v-for="row in block.ranking" :key="row.name">
						<span class="rank">#{{ row.place }}</span>
						<strong>{{ row.name }}</strong>
						<span>{{ formatMetric(row.result) }} · {{ row.result.label }}</span>
					</li>
				</ul>
			</details>
		</template>
		<UnsoapedMetrics v-else :metrics="block.metrics" />

		<UnsoapedShare v-if="block.type === 'summary'" :title="block.title" :year="year" :path="`${path}#${block.id}`" :metrics="metrics" />
		<details v-else class="block-sharing">
			<summary>Share<span class="sr-only"> {{ block.title }}</span></summary>
			<UnsoapedShare :title="block.title" :year="year" :path="`${path}#${block.id}`" :metrics="metrics" />
		</details>
	</article>
</template>

<style scoped>
.story-block {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: .85rem;
	min-width: 0;
	padding: clamp(1rem, 3vw, 2rem);
	border: 1px solid color-mix(in srgb,currentColor 33%,transparent);
	background: color-mix(in srgb,var(--scene-fg) 5%,var(--scene-bg));
	scroll-margin-block-start: 5.5rem;
}
.story-block h3 { font-weight: 880; font-size: clamp(1.04rem, 2.2vw, 1.52rem); line-height: 1.08; letter-spacing: -.035em; overflow-wrap: anywhere; }
.story-block:target { outline: 3px solid currentColor; outline-offset: -3px; }
.block-description, .ranking-detail { font-size: .82rem; }
.block-chart, .block-summary, .block-comparison, .block-preview { grid-column: 1 / -1; }
.block-summary { padding: clamp(1.6rem, 6vw, 5rem); --scene-fg: #e6ff55; --scene-bg: #17131d; background: var(--scene-bg); color: var(--scene-fg); }
.block-summary h3 { font-size: clamp(2rem, 6vw, 5rem); }
.block-comparison { border-inline-start: .45rem solid currentColor; }
.block-award { background: #211b2a; color: #fff5e3; --scene-fg: #fff5e3; --scene-bg: #211b2a; }
.award-winner { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
.award-star { color: #f5c66f; font-size: 2rem; }
.award-winner strong, .award-winner div span { display: block; }
.award-winner strong { color: #f5c66f; font-size: clamp(1.15rem, 4vw, 1.65rem); line-height: 1.05; overflow-wrap: anywhere; }
.award-winner div span { font-size: .75rem; margin-top: .32rem; }
.ranking-detail summary, .block-sharing summary { cursor: pointer; text-decoration: underline; text-underline-offset: .18em; }
.ranking-detail ul { margin-block: .6rem; }
.ranking-detail li { display: grid; grid-template-columns: 2.2em minmax(0,1fr) minmax(0,1fr); gap: .45rem; border-top: 1px solid currentColor; padding-block: .38rem; overflow-wrap: anywhere; }
.ranking-detail p { margin-block: .6rem; }
.rank { font-weight: 850; font-variant-numeric: tabular-nums; }
.block-sharing { margin-top: auto; font-size: .72rem; }
.block-sharing[open] summary { margin-bottom: .5rem; }
</style>
