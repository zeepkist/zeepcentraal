<script setup lang="ts">
import { formatMetric } from './format'
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ block: UnsoapedBlock; year: number; path: string; featured?: boolean }>()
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
	<article :id="block.id" class="story-block" tabindex="-1" :class="[`block-${block.type}`, { 'featured-block': featured }]" :data-concept="block.concept">
		<h3>{{ block.title }}</h3>
		<p v-if="block.description" class="block-description">{{ block.description }}</p>
		<UnsoapedChart v-if="block.type === 'chart'" :chart="block" />
		<UnsoapedPreview v-else-if="block.type === 'preview'" :preview="block" />
		<template v-else-if="block.type === 'award' || block.type === 'ranking'">
			<p v-if="block.type === 'award'" class="award-criteria">{{ block.criteria }}</p>
			<UnsoapedMetrics v-if="block.type === 'ranking' && block.metrics" :metrics="block.metrics" />
			<ol class="ranking-list" :aria-label="`${block.title} rankings`">
				<li v-for="row in block.ranking" :key="row.name" :class="{ winner: row.place === 1 }">
					<span class="rank">
						<UIcon v-if="block.type === 'award' && row.place === 1" name="i-tabler-trophy" class="size-6" aria-hidden="true" />
						<span :class="{ 'sr-only': block.type === 'award' && row.place === 1 }">#{{ row.place }}</span>
					</span>
					<strong>{{ row.name }}</strong>
					<span class="ranking-value">{{ formatMetric(row.result) }} <small>{{ row.result.label }}</small></span>
				</li>
			</ol>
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
	padding-block: 1rem;
	border-block-start: 1px solid color-mix(in srgb,currentColor 34%,transparent);
	scroll-margin-block-start: 5.5rem;
}
.story-block h3 { font-weight: 820; font-size: clamp(1.35rem, 2.7vw, 2.2rem); line-height: 1.1; overflow-wrap: anywhere; }
.story-block:target { outline: 3px solid currentColor; outline-offset: .4rem; }
.block-description, .award-criteria { font-size: .95rem; }
.block-chart, .block-summary, .block-comparison, .block-preview, .featured-block { grid-column: 1 / -1; }
.featured-block {
	padding-block: clamp(1rem, 5vw, 3rem);
	border-block: .2rem solid currentColor;
}
.featured-block h3 { font-size: clamp(1.8rem, 4vw, 3.25rem); }
.block-summary { padding: clamp(1.6rem, 6vw, 5rem); --scene-fg: #e6ff55; --scene-bg: #17131d; background: var(--scene-bg); color: var(--scene-fg); }
.block-summary h3 { font-size: clamp(2rem, 6vw, 5rem); }
.block-comparison { padding-inline-start: clamp(.85rem, 3vw, 2.5rem); border-inline-start: .35rem solid currentColor; border-block-start: 0; }
.block-award { --scene-fg: #fff5e3; --scene-bg: #17131d; color: var(--scene-fg); background: var(--scene-bg); }
.block-award h3 { font-size: clamp(1.4rem, 2.8vw, 2.4rem); color: #f5c66f; }
.ranking-list { margin-block: .15rem .5rem; }
.ranking-list li { display: grid; align-items: center; grid-template-columns: 2rem minmax(0,1fr) minmax(0,.8fr); gap: .5rem; border-top: 1px solid color-mix(in srgb,currentColor 28%,transparent); padding-block: .52rem; overflow-wrap: anywhere; }
.ranking-list .winner { font-size: 1.2rem; }
.block-award .winner { color: #f5c66f; }
.ranking-value { text-align: end; font-weight: 800; }
.ranking-value small { display: block; font-size: .75rem; font-weight: 600; }
.rank { font-weight: 850; font-variant-numeric: tabular-nums; }
.block-sharing { margin-top: auto; font-size: .79rem; }
.block-sharing summary { cursor: pointer; text-decoration: underline; text-underline-offset: .18em; }
.block-sharing[open] summary { margin-bottom: .5rem; }
</style>
