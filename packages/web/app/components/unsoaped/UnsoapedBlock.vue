<script setup lang="ts">
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ block: UnsoapedBlock; featured?: boolean }>()
const blockGallery = computed(
	() => props.block.type === 'ranking' && props.block.ranking[0]?.blockId !== undefined,
)
const card = computed(() => {
	const { block, featured } = props
	return (
		!blockGallery.value &&
		(block.type === 'ranking' ||
			block.type === 'award' ||
			(block.type === 'stats' && !featured))
	)
})
</script>

<template>
	<article
		:id="block.id"
		class="story-block"
		:data-enter="card ? 'card' : undefined"
		tabindex="-1"
		:class="[
			`block-${block.type}`,
			{
				'featured-block': featured,
				'block-gallery': blockGallery,
				'full-chart':
					block.type === 'chart' && ['bars', 'months', 'line'].includes(block.style),
			},
		]"
		:data-concept="block.concept"
	>
		<img
			v-if="block.image"
			data-enter="art"
			class="stat-art"
			:src="block.image"
			loading="lazy"
			width="128"
			height="128"
			alt=""
		/>
		<UnsoapedMedalIntro v-if="block.id === 'a-mountain-of-medals'" />
		<div
			v-if="block.type === 'preview' && block.metrics?.length"
			class="preview-summary"
			data-enter="card"
		>
			<h3>{{ block.title }}</h3>
			<UnsoapedMetrics :metrics="block.metrics" />
		</div>
		<h3 v-else-if="block.id !== 'a-mountain-of-medals'" data-enter="copy">{{ block.title }}</h3>
		<p v-if="block.description" class="block-description">{{ block.description }}</p>
		<UnsoapedMedalMountain
			v-if="block.type === 'chart' && block.id === 'a-mountain-of-medals'"
			:chart="block"
		/>
		<UnsoapedChart v-else-if="block.type === 'chart'" :chart="block" />
		<UnsoapedPreview v-else-if="block.type === 'preview'" :preview="block" />
		<template v-else-if="block.type === 'award' || block.type === 'ranking'">
			<p v-if="block.type === 'award'" class="award-criteria">{{ block.criteria }}</p>
			<UnsoapedMetrics
				v-if="block.type === 'ranking' && block.metrics?.length"
				:metrics="block.metrics"
			/>
			<UnsoapedBlockRanking v-if="blockGallery" :rows="block.ranking" :label="block.title" />
			<UnsoapedRanking
				v-else
				:label="`${block.title} rankings`"
				:rows="block.ranking"
				:award="block.type === 'award'"
				:places-only="
					['your-community-awards', 'your-podium-finishes', 'your-near-misses'].includes(
						block.id,
					)
				"
			/>
		</template>
		<UnsoapedMetrics
			v-else-if="block.id === 'your-global-ranking'"
			:metrics="block.metrics"
			progress
		/>
		<UnsoapedMetrics
			v-else
			:standing="!!block.awardGroup"
			:featured="featured"
			:metrics="block.metrics"
			:medals="block.id === 'adventure-awaits'"
		/>
	</article>
</template>

<style scoped>
.preview-summary {
	display: grid;
	gap: 0.85rem;
}
.story-block {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: 0.85rem;
	min-width: 0;
	padding-block: 1rem;
	scroll-margin-block-start: 5.5rem;
}
.story-block h3 {
	font-weight: 820;
	font-size: clamp(1.35rem, 2.7vw, 2.2rem);
	line-height: 1.1;
	overflow-wrap: anywhere;
}
.story-block:target {
	outline: 3px solid currentColor;
	outline-offset: 0.4rem;
}
.block-description,
.award-criteria {
	font-size: 0.95rem;
}
#every-millisecond-matters:has(+ #your-most-valuable-personal-bests) {
	grid-column: 1;
}
.full-chart {
	min-height: calc(100svh - var(--nav-height));
	justify-content: center;
}
.block-chart,
.block-comparison,
.block-preview,
.featured-block,
.block-gallery,
#your-global-ranking,
#your-world-record-collection,
#adventure-awaits {
	grid-column: 1 / -1;
}
#your-world-record-collection :deep(.metric-grid) {
	grid-template-columns: repeat(4, minmax(0, 1fr));
}
#your-world-record-collection :deep(dd) {
	font-size: clamp(2rem, 5vw, 5rem);
}
@media (max-width: 620px) {
	#your-world-record-collection :deep(.metric-grid) {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}
.stat-art {
	align-self: center;
	width: clamp(4rem, 9svh, 7rem);
	rotate: -12deg;
}
.featured-block {
	padding-block: clamp(1rem, 5vw, 3rem);
}
.featured-block h3 {
	font-size: clamp(1.8rem, 4vw, 3.25rem);
}
.block-comparison {
	padding-inline: 0;
}
.block-award {
	--scene-fg: #fff5e3;
	--scene-bg: #17131d;
	color: var(--scene-fg);
	background: var(--scene-bg);
}
.block-award h3 {
	font-size: clamp(1.4rem, 2.8vw, 2.4rem);
	color: #f5c66f;
}
</style>
